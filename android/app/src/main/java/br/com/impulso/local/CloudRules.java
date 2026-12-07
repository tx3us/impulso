package br.com.impulso.local;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;

/** Decisions independent of Android and network. No last-write-wins. */
public final class CloudRules {
    private CloudRules(){}
    public static final int MAX_BYTES=5*1024*1024, MAX_FILES=5000;
    public static String sha(byte[] data){
        try{byte[] hash=MessageDigest.getInstance("SHA-256").digest(data);StringBuilder b=new StringBuilder(64);for(byte n:hash)b.append(String.format(Locale.ROOT,"%02x",n&255));return b.toString();}
        catch(Exception e){throw new IllegalStateException(e);}
    }
    public static String signature(Collection<String> ids){
        TreeSet<String> sorted=new TreeSet<>(ids);
        return sha(String.join("\n",sorted).getBytes(StandardCharsets.UTF_8));
    }
    public static boolean canUpload(String base,Collection<String> current){
        return base!=null&&base.equals(signature(current));
    }
    public static boolean validId(String id){return id!=null&&id.matches("[A-Za-z0-9_-]{1,200}");}
}