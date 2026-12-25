export const NOISE=`
float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n3(p);p=p*2.03+7.1;a*=.5;}return s;}`;
export const STAR=`varying vec3 vO,vN,vP;uniform float uT,uE,uA,uHot,uSpot,uCrust,uSeed,uSil;uniform vec3 uTint;
float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n3(p);p=p*2.03+7.1;a*=.5;}return s;}
float cell(vec3 p,float t){vec3 i=floor(p),f=fract(p);float a=1.,b=1.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 g=vec3(x,y,z),q=i+g;vec3 k=vec3(h(q),h(q+19.7),h(q+41.3));k=.5+.38*sin(t+6.283*k);float d=length(g+k-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return smoothstep(.02,.42,b-a);}
void main(){
 vec3 o=vO+uSeed;vec3 Vw=normalize(cameraPosition-vP);float m=max(dot(normalize(vN),Vw),0.),f=1.-m;
 vec3 w=vec3(fbm(o*2.2+uT*.03),fbm(o*2.2+5.2-uT*.025),fbm(o*2.2+9.1));
 float big=fbm(o*2.4+w*1.7+uT*.02),fine=.42*fbm(o*9.+w*3.-uT*.07)+.40*cell(o*13.+w*2.2,uT*.22)+.30*cell(o*29.+w*3.,uT*.35);
 float s=smoothstep(.28,.74,big)*.62+smoothstep(.3,.7,fine)*.38;
 vec3 deep=uTint*uTint*uTint*.34,lite=mix(uTint,vec3(1.),.03+.34*uHot*uHot*uHot);
 /* 은색: 가운데는 희고 가장자리로 갈수록 푸르다. 무늬는 금색보다 잔잔하다 */
 if(uSil>.5){float co=pow(m,1.5);s=mix(s,smoothstep(.30,.72,big*.8+fbm(o*17.+w*4.-uT*.05)*.2),.72);deep=mix(uTint*uTint*.42,mix(uTint,vec3(1.),.35)*.78,co);lite=mix(uTint*uTint,vec3(1.),.12+.86*co);}
 float con=mix(1.,.78,smoothstep(.6,1.,uHot));
 vec3 c=mix(deep,lite,mix(1.,s,con))*(.20+1.35*uHot*uHot)*(.38+.72*pow(m,.6));
 c*=1.+.55*uSil;c+=uTint*pow(f,3.)*uHot*.75;
 float sp=smoothstep(.60,.70,fbm(o*2.9+31.))*uSpot,pen=smoothstep(.52,.66,fbm(o*2.9+31.))*uSpot;
 c*=1.-.55*pen;c=mix(c,uTint*uTint*.025,sp*.92);
 float rd=1.-abs(2.*fbm(o*2.3+w*1.1)-1.);
 float wide=mix(.90,.965,smoothstep(.78,1.,uCrust));
 float cr=smoothstep(wide,1.,rd)*smoothstep(.30,.62,fbm(o*1.5+17.)+mix(.28,-.02,smoothstep(.78,1.,uCrust)));
 float near=smoothstep(wide-.22,1.,rd);
 vec3 rock=vec3(.052,.050,.058)*(.35+1.3*fbm(o*7.))*(.3+.9*max(dot(normalize(vN),normalize(vec3(-.7,.45,.55))),0.));
 float pulse=.82+.18*sin(uT*1.1+big*9.);
 vec3 shell=rock+mix(uTint,vec3(1.),.12)*cr*mix(1.25,.95,smoothstep(.78,1.,uCrust))*pulse+uTint*uTint*near*near*.10*pulse;
 vec3 ed=normalize(vec3(.28,-.22,.93));float only=mix(1.,smoothstep(.62,.97,dot(normalize(vN),ed)),smoothstep(.78,1.,uCrust));
 shell=rock+(shell-rock)*only;
 c=mix(c,shell,step(.01,uCrust));
 gl_FragColor=vec4(c*uA,1.);}`;
export const HALO=`varying vec2 vU;uniform float uT,uA,uHot,uCor,uFl,uSeed;uniform vec3 uTint;
float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n3(p);p=p*2.03+7.1;a*=.5;}return s;}
void main(){vec2 p=vU*4.6;float r=length(p),a=atan(p.y,p.x),d=max(r-1.,0.);
 vec3 dir=vec3(p/max(r,.001),uSeed);
 float st=fbm(vec3(dir.xy*3.2,uSeed+uT*.05+d*.25)),st2=fbm(vec3(dir.xy*9.,uSeed*2.-uT*.07+d*.4));
 float glow=(exp(-d*mix(7.,1.55,uCor))*.5+exp(-d*mix(16.,5.,uCor))*.6)*uCor;
 float rays=pow(smoothstep(.30,.78,st*.65+st2*.35),1.6)*exp(-d*mix(5.,1.25,uCor))*uCor*.95;
 float hgt=(.10+.62*pow(smoothstep(.42,.78,fbm(vec3(dir.xy*2.1,uSeed+uT*.035))),1.5))*uFl;
 vec3 q=vec3(dir.xy*(5.+d*2.),d*3.2-uT*.32+uSeed);float lick=fbm(q+fbm(q*1.7)*1.3);
 float fl=smoothstep(.36,.72,lick+.30*(1.-d/max(hgt,.001)))*smoothstep(hgt,hgt*.15,d)*step(.001,uFl);
 vec3 c=mix(uTint*uTint,uTint,.55)*glow+uTint*rays*.6+mix(uTint*uTint,mix(uTint,vec3(1.),.2),smoothstep(.55,.9,lick))*fl*1.15;
 c*=smoothstep(4.6,2.9,r);
 gl_FragColor=vec4(c*uA,1.);}`;
export const AIR=`varying vec2 vU;uniform float uA,uAct;uniform vec3 uLv;uniform float uSh;void main(){vec2 p=vU*1.3;float r=length(p),d=max(r-1.,0.);float day=smoothstep(-.35,.8,dot(p/max(r,.001),uLv.xy));
 float k=(exp(-d*42.)*.62+exp(-d*13.)*.13)*day*smoothstep(1.3,1.15,r);gl_FragColor=vec4(vec3(.48,.66,.90)*k*uAct*uA*uSh,1.);}`;
