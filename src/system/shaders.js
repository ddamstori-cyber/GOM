export const NOISE=`
float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n3(p);p=p*2.03+7.1;a*=.5;}return s;}`;
export const STAR=`varying vec3 vO,vN,vP;uniform float uT,uE,uA,uHot,uSpot,uCrust,uSeed;uniform vec3 uTint;
float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n3(p);p=p*2.03+7.1;a*=.5;}return s;}
void main(){
 vec3 o=vO+uSeed;vec3 Vw=normalize(cameraPosition-vP);float m=max(dot(normalize(vN),Vw),0.),f=1.-m;
 vec3 w=vec3(fbm(o*2.2+uT*.03),fbm(o*2.2+5.2-uT*.025),fbm(o*2.2+9.1));
 float big=fbm(o*2.4+w*1.7+uT*.02),fine=fbm(o*9.+w*3.-uT*.07);
 float s=smoothstep(.28,.74,big)*.62+smoothstep(.3,.7,fine)*.38;
 vec3 deep=uTint*uTint*uTint*.34,lite=mix(uTint,vec3(1.),.03+.34*uHot*uHot*uHot);
 float con=mix(1.,.78,smoothstep(.6,1.,uHot));
 vec3 c=mix(deep,lite,mix(1.,s,con))*(.20+1.35*uHot*uHot)*(.38+.72*pow(m,.6));
 c+=uTint*pow(f,3.)*uHot*.75;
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
export const PLANET=`varying vec3 vO,vN,vP;uniform vec3 uSun,uSunCol;uniform float uSunI;uniform int uMe,uStar;uniform vec4 uBody[NB];uniform float uT,uA,uSeed,uAct,uBump;uniform vec3 uOn,uOff;
float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n3(p);p=p*2.03+7.1;a*=.5;}return s;}
vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float crater(vec3 p){vec3 i=floor(p),f=fract(p);float v=0.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 c=vec3(x,y,z),k=h3(i+c);if(k.z<.52)continue;float R=.12+.42*k.x*k.x,d=length(c+.15+.7*k-f)/R;v+=(smoothstep(1.25,1.,d)*smoothstep(.72,1.,d)*.5-smoothstep(.95,.35,d)*.8)*R;}return v;}
float land(vec3 o){vec3 w=vec3(fbm(o*1.8),fbm(o*1.8+4.),fbm(o*1.8+8.));return fbm(o*2.1+w*1.3);}
float rough(vec3 o){return crater(o*2.4)*.9+crater(o*5.2+3.)*.38+fbm(o*6.)*.10;}
void main(){vec3 o=vO+uSeed,G=normalize(vN),S=uSun-vP,L=normalize(S),Vw=normalize(cameraPosition-vP);float dl=length(S),f=1.-max(dot(G,Vw),0.),gl=dot(G,L);
 float grow=clamp(uAct*1.5-.5*fbm(o*1.6+40.),0.,1.);grow=smoothstep(.0,.8,grow);
 float e=.02,R=rough(o);vec3 g=(vec3(rough(o+vec3(e,0,0)),rough(o+vec3(0,e,0)),rough(o+vec3(0,0,e)))-R)/e;
 vec3 Nr=normalize(G-(g-G*dot(g,G))*.40*(1.-grow));
 vec3 off=uOff*(.78+.5*fbm(o*2.2))*(1.+R*.9);
 float s=land(o);float lum=dot(uOn,vec3(.3,.5,.2));vec3 soft=mix(uOn,vec3(lum),.14);vec3 on=mix(soft*.55,mix(soft,vec3(.60,.69,.78),.12),smoothstep(.36,.66,s));
 vec3 base=mix(off,on,grow);
 float sh=1.;for(int i=0;i<NB;i++){if(i==uMe||i==uStar)continue;vec3 b=uBody[i].xyz-vP;float t=dot(b,L);if(t>0.&&t<dl){float q=length(b-L*t),R=uBody[i].w,p=.10+t/dl*.75;sh*=mix(1.,smoothstep(R-p*.6,R+p,q),.9);}}
 float I=uSunI*sh/(1.+dl*dl*.004);
 float nd=smoothstep(-.05,1.,dot(Nr,L));vec3 c=base*nd*1.35;
 vec3 q=o*1.7+vec3(uT*.012,0.,uT*.008);vec3 w=vec3(fbm(q*1.6),fbm(q*1.6+3.),fbm(q*1.6+6.));
 float cl=smoothstep(.50,.72,fbm(q*vec3(1.4,2.4,1.4)+w*1.6))*grow;
 c=mix(c,vec3(.86,.91,.97)*smoothstep(-.08,.95,gl)*.98,cl*.88);
 float day=smoothstep(-.25,.7,gl);
 c*=uSunCol*I;c+=mix(base,vec3(.80,.86,.93),cl*.8)*(.075+.15*max(dot(Nr,Vw),0.));c+=uOn*pow(f,3.)*.22*grow;c+=I*vec3(.52,.68,.88)*(pow(f,3.4)*.62+pow(f,1.4)*.05)*day*grow;
 c+=vec3(.010,.012,.018)+vec3(.035,.042,.06)*pow(f,4.);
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
export const AIR=`varying vec2 vU;uniform float uA,uAct;uniform vec3 uLv;void main(){vec2 p=vU*1.3;float r=length(p),d=max(r-1.,0.);float day=smoothstep(-.35,.8,dot(p/max(r,.001),uLv.xy));
 float k=(exp(-d*42.)*.62+exp(-d*13.)*.13)*day*smoothstep(1.3,1.15,r);gl_FragColor=vec4(vec3(.48,.66,.90)*k*uAct*uA,1.);}`;
