package tn.roomglow.panel;
import java.util.List;
public class S { static int n;
 static String x(List<byte[]> l){ StringBuilder b=new StringBuilder(); for(byte[] a:l){ if(b.length()>0)b.append(' '); for(byte v:a)b.append(String.format("%02x",v)); } return b.toString(); }
 static void eq(String a,String b){ n++; if(!a.equals(b)) throw new AssertionError(n+" got "+a+" want "+b); }
 static StripCode.Look l(boolean on,int r,int g,int b,int v,String f){ return new StripCode.Look(on,r,g,b,v,f,50); }
 public static void main(String[] q){ StripCode c=StripCode.of("ELK-BLEDOM   ");
  StripCode.Look red=l(true,255,0,0,50,""), off=l(false,255,0,0,50,"");
  eq(x(c.plan(null,red)),"7e0404f00001ff00ef 7e070503ff00000aef 7e04013201ff0201ef");
  eq(x(c.plan(red,red)),""); eq(x(c.plan(red,off)),"7e0404000000ff00ef"); eq(x(c.plan(off,l(false,1,2,3,9,""))),"");
  eq(x(c.plan(red,l(true,255,0,0,80,""))),"7e04015001ff0201ef"); eq(x(c.plan(red,l(true,0,16,255,50,""))),"7e0705030010ff0aef");
  eq(x(c.plan(red,l(true,255,0,0,50,"Fade 7 colors"))),"7e07038a03ffff00ef 7e07023200000000ef"); eq(x(c.plan(l(true,255,0,0,50,"Fade 7 colors"),red)),"7e070503ff00000aef");
  eq(x(c.plan(off,red)),"7e0404f00001ff00ef 7e070503ff00000aef 7e04013201ff0201ef"); eq(x(c.hello()),"");
  StripCode m=StripCode.of("MELK-OA10"); eq(x(m.hello()),"7e0783 7e0404"); eq(x(m.plan(red,l(true,255,0,0,50,"Jump"))),"7e05038006ffff00ef 7e040232ffffff00ef");
  eq(StripCode.of("LEDBLE-01-9201").write,"ffe1"); eq(""+StripCode.known("ELK-BLEDOM")+StripCode.known("melk-x")+StripCode.known("TV")+StripCode.known(null),"truetruefalsefalse");
  eq(""+c.gap(c.plan(null,red).get(0))+c.gap(c.plan(null,red).get(1))+StripCode.of("ELK-BLEDDM").gap(c.plan(null,red).get(1)),"300110300");
  for(String k:new String[]{"ELK-BLEDOB","ELK-BLEDDM","ELK-BLE","ELK-BULB2","ELK-BULB","ELK-LAMPL","MELK","MELK-OF21","MELK-OG10","MELK-OA21","LEDBLE","ELK-XYZ"}) for(byte[] b:StripCode.of(k).plan(null,l(true,1,2,3,4,"Fade 7 colors"))) eq(b.length+" "+(b[0]&255)+" "+(b[8]&255),"9 126 239");
  StripCode.Look a=new StripCode.Look(true,1,2,3,50,"Jump 7 colors",50), z=new StripCode.Look(true,1,2,3,50,"Jump 7 colors",90); eq(x(c.plan(a,z)),"7e07025a00000000ef"); eq(x(c.plan(new StripCode.Look(true,1,2,3,50,"",5),new StripCode.Look(true,1,2,3,50,"",90))),""); eq(x(c.plan(red,l(true,255,0,0,50,"Nope"))),"7e070503ff00000aef");
  eq(""+c.modes().size()+" "+new java.util.TreeSet<Integer>(c.modes().values()).size()+" "+java.util.Collections.min(c.modes().values())+" "+java.util.Collections.max(c.modes().values()),"22 22 135 156");
  eq(""+m.modes().size()+" "+StripCode.of("MELK-X").modes().size()+" "+StripCode.of("MELK-OA21").modes().size()+" "+new java.util.TreeSet<Integer>(StripCode.of("MELK-OA21").modes().values()).size(),"214 214 220 220");
  eq(x(StripCode.of("MELK-OF21").plan(red,l(true,255,0,0,50,"Mode 7"))),"7e07030706ffff00ef");
  System.out.println("strip tests passed "+n); } }
