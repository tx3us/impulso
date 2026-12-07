package br.com.impulso.local;
import java.util.*;
public class CloudRulesTest {
 static void check(boolean v,String label){if(!v)throw new AssertionError(label);}
 public static void main(String[] args){
  String base=CloudRules.signature(List.of("file_A","file_B"));
  check(CloudRules.canUpload(base,List.of("file_B","file_A")),"order");
  check(!CloudRules.canUpload(base,List.of("file_A","file_B","other_device")),"concurrent");
  check(!CloudRules.canUpload(base,List.of("file_B")),"deletion");
  check(!CloudRules.canUpload("",List.of("file_A")),"first connection");
  check(CloudRules.canUpload(CloudRules.signature(List.of()),List.of()),"empty account");
  check(CloudRules.validId("file_1-A")&&!CloudRules.validId("../private"),"identifier");
  System.out.println("PASS: assinatura de versões, conflito, primeira conexão e identificadores.");
 }
}