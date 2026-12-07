package br.com.impulso.local;

import org.json.*;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import javax.net.ssl.HttpsURLConnection;

/** Native-only Drive appDataFolder API. Never exposes credentials to WebView. */
final class CloudDrive {
    static final String SCOPE="https://www.googleapis.com/auth/drive.appdata";
    private static final String API="https://www.googleapis.com/drive/v3/";
    private final String token;
    CloudDrive(String token){if(token==null||token.isEmpty())throw new IllegalArgumentException();this.token=token;}
    static final class HttpError extends IOException{
        final int status;HttpError(int s){super("Google Drive: HTTP "+s);status=s;}
    }
    static final class Entry {
        final String id,date,hash;final long size;
        Entry(JSONObject o)throws Exception{
            id=o.getString("id");date=o.getString("createdTime");size=o.getLong("size");
            hash=o.getJSONObject("appProperties").getString("sha256");
            if(!CloudRules.validId(id)||!hash.matches("[a-f0-9]{64}")||size<1||size>CloudRules.MAX_BYTES)throw new IOException("Cópia incompatível.");
        }
        JSONObject json()throws Exception{return new JSONObject().put("id",id).put("date",date).put("size",size);}
    }
    static final class Listing {
        final List<Entry> entries;final String signature;
        Listing(List<Entry> entries){this.entries=entries;List<String> ids=new ArrayList<>();for(Entry e:entries)ids.add(e.id);signature=CloudRules.signature(ids);}
        Entry find(String id){for(Entry e:entries)if(e.id.equals(id))return e;return null;}
        JSONArray preview()throws Exception{JSONArray a=new JSONArray();for(int i=0;i<Math.min(20,entries.size());i++)a.put(entries.get(i).json());return a;}
    }
    private static String esc(String s)throws Exception{return URLEncoder.encode(s,"UTF-8");}
    private byte[] request(String method,String url,byte[] body,String type,int max)throws Exception{
        HttpsURLConnection c=(HttpsURLConnection)new URL(url).openConnection();
        try{
            c.setConnectTimeout(15000);c.setReadTimeout(25000);c.setInstanceFollowRedirects(false);
            c.setRequestMethod(method);c.setRequestProperty("Authorization","Bearer "+token);
            if(body!=null){c.setDoOutput(true);c.setRequestProperty("Content-Type",type);c.setFixedLengthStreamingMode(body.length);try(OutputStream out=c.getOutputStream()){out.write(body);}}
            int status=c.getResponseCode();if(status<200||status>=300)throw new HttpError(status);
            try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
                byte[] buf=new byte[8192];int n,total=0;while((n=in.read(buf))!=-1){total+=n;if(total>max)throw new IOException("Resposta excede o limite.");out.write(buf,0,n);}return out.toByteArray();
            }
        }finally{c.disconnect();}
    }
    private JSONObject json(String method,String url,byte[] body,String type)throws Exception{return new JSONObject(new String(request(method,url,body,type,2*1024*1024),StandardCharsets.UTF_8));}
    JSONObject account()throws Exception{
        JSONObject u=json("GET",API+"about?fields="+esc("user(permissionId,emailAddress)"),null,null).getJSONObject("user");
        if(u.optString("permissionId").isEmpty()||u.optString("emailAddress").isEmpty())throw new IOException("Não foi possível identificar a conta.");
        return u;
    }
    Listing list()throws Exception{
        List<Entry> entries=new ArrayList<>();String page="";
        do{
            String url=API+"files?spaces=appDataFolder&pageSize=100&orderBy="+esc("createdTime desc")+"&q="+esc("trashed = false and appProperties has { key='kind' and value='impulso-checkpoint-v1' }")+"&fields="+esc("nextPageToken,files(id,createdTime,size,appProperties)");
            if(!page.isEmpty())url+="&pageToken="+esc(page);
            JSONObject o=json("GET",url,null,null);JSONArray a=o.getJSONArray("files");
            for(int i=0;i<a.length();i++){entries.add(new Entry(a.getJSONObject(i)));if(entries.size()>CloudRules.MAX_FILES)throw new IOException("Limite de histórico atingido. Revise as cópias antes de enviar mais.");}
            page=o.optString("nextPageToken","");
        }while(!page.isEmpty());
        return new Listing(entries);
    }
    String upload(byte[] data,String hash)throws Exception{
        if(data.length==0||data.length>CloudRules.MAX_BYTES||!CloudRules.sha(data).equals(hash))throw new IOException("Cópia inválida.");
        String boundary="impulso_"+UUID.randomUUID().toString().replace("-","");
        JSONObject meta=new JSONObject().put("name","impulso-"+hash.substring(0,16)+".json").put("parents",new JSONArray().put("appDataFolder"))
            .put("mimeType","application/json").put("appProperties",new JSONObject().put("kind","impulso-checkpoint-v1").put("sha256",hash));
        ByteArrayOutputStream body=new ByteArrayOutputStream();
        body.write(("--"+boundary+"\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n"+meta+"\r\n--"+boundary+"\r\nContent-Type: application/json\r\n\r\n").getBytes(StandardCharsets.UTF_8));
        body.write(data);body.write(("\r\n--"+boundary+"--\r\n").getBytes(StandardCharsets.UTF_8));
        JSONObject result=json("POST","https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,size,appProperties",body.toByteArray(),"multipart/related; boundary="+boundary);
        String id=result.getString("id");
        if(!CloudRules.validId(id)||result.getLong("size")!=data.length||!hash.equals(result.getJSONObject("appProperties").getString("sha256")))throw new IOException("Envio não confirmado.");
        return id;
    }
    byte[] download(Entry e)throws Exception{
        byte[] bytes=request("GET",API+"files/"+esc(e.id)+"?alt=media",null,null,CloudRules.MAX_BYTES);
        if(bytes.length!=e.size||!CloudRules.sha(bytes).equals(e.hash))throw new IOException("A cópia baixada não corresponde ao conteúdo registrado.");
        return bytes;
    }
}