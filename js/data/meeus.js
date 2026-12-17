var o0=.01720209895,s0=149597870,c0=.397777156,r0=.917482062;function e0(o){return .0057755183*o}var i0=24000005e-1,C=2451545,a0=2415020,_=24150203135e-4,u0=24332824235e-4,O=365.25,U=36525,R=365.2421988,h0=365.25636;function l0(o){return C+O*(o-2e3)}function p0(o){return 2e3+(o-C)/O}function f0(o){return _+R*(o-1900)}function M0(o){return 1900+(o-_)/R}function d0(o){return(o-C)/U}function x0(o){return(1+Math.cos(o))*.5}var T=class{constructor(t,n,s,c){this._ra=t||0,this._dec=n||0,this.range=s,this.elongation=c}get ra(){return this._ra}set ra(t){this._ra=t}get dec(){return this._dec}set dec(t){this._dec=t}get lon(){return this._ra}set lon(t){this._ra=t}get lat(){return this._dec}set lat(t){this._dec=t}};function m0(o,t){let n=o.ra,s=o.dec,c=t.ra,r=t.dec,a=Math.sin(s),h=Math.cos(s),f=Math.sin(r),p=Math.cos(r),M=Math.sin(c-n),x=Math.cos(c-n),P=Math.atan2(p*M,f*h-p*a*x);return P<0&&(P+=2*Math.PI),P}var X=10*Math.PI/180/60,P0=Math.cos(X);function A0(o,t){let n=o%t;return n<0&&(n+=t),n}function I0(o,...t){let n=Array.isArray(t[0])?t[0]:t,s=n.length-1,c=n[s];for(;s>0;)s--,c=c*o+n[s];return c}function g0(o,t){let n=o/t;return Math.floor(n)}function w0(o,t){return o<t?-1:o>t?1:0}function L0(o){return[Math.sin(o),Math.cos(o)]}function y0(o){return Math.PI/180*o}function b0(o){return 180/Math.PI*o}function J0(o){let t=Math.trunc(o),n=Math.abs(o-t);return[t,n]}function T0(o,t=14){return parseFloat(o.toFixed(t))}function C0(o,t){let n=new Error(o);return n.code=t,n}var e={K:o0,AU:s0,SOblJ2000:c0,COblJ2000:r0,lightTime:e0,JMod:i0,J2000:C,J1900:a0,B1900:_,B1950:u0,JulianYear:O,JulianCentury:U,BesselianYear:R,meanSiderealYear:h0,JulianYearToJDE:l0,JDEToJulianYear:p0,BesselianYearToJDE:f0,JDEToBesselianYear:M0,J2000Century:d0,illuminated:x0,Coord:T,limb:m0,SmallAngle:X,CosSmallAngle:P0,pmod:A0,horner:I0,floorDiv:g0,cmp:w0,sincos:L0,toRad:y0,toDeg:b0,modf:J0,round:T0,errorCode:C0};var{asin:X0,sin:m}=Math,i=Math.PI/180;function Z(o){let t=e.horner(o,297.8501921*i,445267.1114034*i,-.0018819*i,i/545868,-i/113065e3),n=e.horner(o,357.5291092*i,35999.0502909*i,-1536e-7*i,i/2449e4),s=e.horner(o,134.9633964*i,477198.8675055*i,.0087414*i,i/69699,-i/14712e3),c=e.horner(o,93.272095*i,483202.0175233*i,-.0036539*i,-i/3526e3,i/86331e4);return[t,n,s,c]}function q0(o){let t=e.J2000Century(o),n=e.horner(t,218.3164477*i,481267.88123421*i,-.0015786*i,i/538841,-i/65194e3),[s,c,r,a]=Z(t),h=119.75*i+131.849*i*t,f=53.09*i+479264.29*i*t,p=313.45*i+481266.484*i*t,M=e.horner(t,1,-.002516,-74e-7),x=M*M,P=3958*m(h)+1962*m(n-a)+318*m(f),g=0,w=-2235*m(n)+382*m(p)+175*m(h-a)+175*m(h+a)+127*m(n-r)-115*m(n+r);z0.forEach(d=>{let[A,k]=e.sincos(s*d.d+c*d.m+r*d.m_+a*d.f);switch(d.m){case 0:P+=d.\u03A3l*A,g+=d.\u03A3r*k;break;case-1:case 1:P+=d.\u03A3l*A*M,g+=d.\u03A3r*k*M;break;case-2:case 2:P+=d.\u03A3l*A*x,g+=d.\u03A3r*k*x;break}}),D0.forEach(d=>{let A=m(s*d.d+c*d.m+r*d.m_+a*d.f);switch(d.m){case 0:w+=d.\u03A3b*A;break;case-1:case 1:w+=d.\u03A3b*A*M;break;case-2:case 2:w+=d.\u03A3b*A*x;break}});let B=e.pmod(n,2*Math.PI)+P*1e-6*i,t0=w*1e-6*i,n0=385000.56+g*.001;return new e.Coord(B,t0,n0)}var z0=(function(){return[[0,0,1,0,6288774,-20905355],[2,0,-1,0,1274027,-3699111],[2,0,0,0,658314,-2955968],[0,0,2,0,213618,-569925],[0,1,0,0,-185116,48888],[0,0,0,2,-114332,-3149],[2,0,-2,0,58793,246158],[2,-1,-1,0,57066,-152138],[2,0,1,0,53322,-170733],[2,-1,0,0,45758,-204586],[0,1,-1,0,-40923,-129620],[1,0,0,0,-34720,108743],[0,1,1,0,-30383,104755],[2,0,0,-2,15327,10321],[0,0,1,2,-12528,0],[0,0,1,-2,10980,79661],[4,0,-1,0,10675,-34782],[0,0,3,0,10034,-23210],[4,0,-2,0,8548,-21636],[2,1,-1,0,-7888,24208],[2,1,0,0,-6766,30824],[1,0,-1,0,-5163,-8379],[1,1,0,0,4987,-16675],[2,-1,1,0,4036,-12831],[2,0,2,0,3994,-10445],[4,0,0,0,3861,-11650],[2,0,-3,0,3665,14403],[0,1,-2,0,-2689,-7003],[2,0,-1,2,-2602,0],[2,-1,-2,0,2390,10056],[1,0,1,0,-2348,6322],[2,-2,0,0,2236,-9884],[0,1,2,0,-2120,5751],[0,2,0,0,-2069,0],[2,-2,-1,0,2048,-4950],[2,0,1,-2,-1773,4130],[2,0,0,2,-1595,0],[4,-1,-1,0,1215,-3958],[0,0,2,2,-1110,0],[3,0,-1,0,-892,3258],[2,1,1,0,-810,2616],[4,-1,-2,0,759,-1897],[0,2,-1,0,-713,-2117],[2,2,-1,0,-700,2354],[2,1,-2,0,691,0],[2,-1,0,-2,596,0],[4,0,1,0,549,-1423],[0,0,4,0,537,-1117],[4,-1,0,0,520,-1571],[1,0,-2,0,-487,-1739],[2,1,0,-2,-399,0],[0,0,2,-2,-381,-4421],[1,1,1,0,351,0],[3,0,-2,0,-340,0],[4,0,-3,0,330,0],[2,-1,2,0,327,0],[0,2,1,0,-323,1165],[1,1,-1,0,299,0],[2,0,3,0,294,0],[2,0,-1,-2,0,8752]].map(t=>{let n={};return["d","m","m_","f","\u03A3l","\u03A3r"].forEach((c,r)=>{n[c]=t[r]}),n})})(),D0=(function(){return[[0,0,0,1,5128122],[0,0,1,1,280602],[0,0,1,-1,277693],[2,0,0,-1,173237],[2,0,-1,1,55413],[2,0,-1,-1,46271],[2,0,0,1,32573],[0,0,2,1,17198],[2,0,1,-1,9266],[0,0,2,-1,8822],[2,-1,0,-1,8216],[2,0,-2,-1,4324],[2,0,1,1,4200],[2,1,0,-1,-3359],[2,-1,-1,1,2463],[2,-1,0,1,2211],[2,-1,-1,-1,2065],[0,1,-1,-1,-1870],[4,0,-1,-1,1828],[0,1,0,1,-1794],[0,0,0,3,-1749],[0,1,-1,1,-1565],[1,0,0,1,-1491],[0,1,1,1,-1475],[0,1,1,-1,-1410],[0,1,0,-1,-1344],[1,0,0,-1,-1335],[0,0,3,1,1107],[4,0,0,-1,1021],[4,0,-1,1,833],[0,0,1,-3,777],[4,0,-2,1,671],[2,0,0,-3,607],[2,0,2,-1,596],[2,-1,1,-1,491],[2,0,-2,1,-451],[0,0,3,-1,439],[2,0,2,1,422],[2,0,-3,-1,421],[2,1,-1,1,-366],[2,1,0,1,-351],[4,0,0,1,331],[2,-1,1,1,315],[2,-2,0,-1,302],[0,0,1,3,-283],[2,1,1,-1,-229],[1,1,0,-1,223],[1,1,0,1,223],[0,1,-2,-1,-220],[2,1,-1,-1,-220],[1,0,1,1,-185],[2,-1,-2,-1,181],[0,1,2,1,-177],[4,0,-2,-1,176],[4,-1,-1,-1,166],[1,0,1,-1,-164],[4,0,1,-1,132],[1,0,-1,-1,-119],[4,-1,0,-1,115],[2,-2,0,1,107]].map(t=>{let n={};return["d","m","m_","f","\u03A3b"].forEach((c,r)=>{n[c]=t[r]}),n})})();function Q(o){return e.pmod(e.horner(e.J2000Century(o),125.0445479*i,-1934.1362891*i,.0020754*i,i/467441,-i/60616e3),2*Math.PI)}function S0(o){return e.pmod(e.horner(e.J2000Century(o),83.3532465*i,4069.0137287*i,-.01032*i,-i/80053,i/18999e3),2*Math.PI)}function E0(o){let[t,n,s,c]=Z(e.J2000Century(o));return Q(o)+-1.4979*i*m(2*(t-c))+-.15*i*m(n)+-.1226*i*m(2*t)+.1176*i*m(2*c)+-.0801*i*m(2*(s-c))}var b=class{constructor(t,n,s,c,...r){arguments.length===1?this.angle=Number(t):this.setDMS(!!t,n,s,c)}setDMS(t=!1,n=0,s=0,c=0){return this.angle=z(t,n,s,c)*Math.PI/180,this}setAngle(t){return this.angle=t,this}rad(){return this.angle}deg(){return this.angle*180/Math.PI}toDMS(){return F(this.deg())}toString(t){let[n,s,c,r]=this.toDMS(),a=L(r,t).toString().replace(/^0\./,".");return(n?"-":"")+(s+"\xB0")+(c+"\u2032")+(a+"\u2033")}toDegString(t){let n=this.deg(),[s,c]=q(Math.abs(n));return c=L(c,t).toString().replace(/^0\./,"."),(n<0?"-":"")+(s+"\xB0")+c}},J=class extends b{setDMS(t=!1,n=0,s=0,c=0){return this.angle=z(t,n,s,c)*15*Math.PI/180,this}hour(){return this.angle*12/Math.PI}deg(){return this.hour()}toString(t){let[n,s,c,r]=this.toDMS(),a=L(r,t).toString().replace(/^0\./,".");return(n?"-":"")+(s+"\u02B0")+(c+"\u1D50")+(a+"\u02E2")}};function z(o,t,n,s){return s=((t*60+n)*60+s)/3600,o?-s:s}function F(o){let t=o<0;o=Math.abs(o);let[n,s]=q(o%360),[c,r]=q(s*60);return s=L(r*60),[t,n,c,s]}var Y=class extends J{constructor(t=0,n=0,s=0,...c){if(super(!1,t,n,s),[].slice.call(arguments).length===1)this.angle=t;else{let a=z(!1,t,n,s)%24;this.angle=a*15*Math.PI/180}}hour(){return(24+this.angle*12/Math.PI%24)%24}},H=class{constructor(t,n,s,c){typeof t=="number"?this.time=t:this.setHMS(t,n,s,c)}setHMS(t=!1,n=0,s=0,c=0){c+=(n*60+s)*60,t&&(c=-c),this.time=c}sec(){return this.time}min(){return this.time/60}hour(){return this.time/3600}day(){return this.time/3600/24}rad(){return this.time*Math.PI/12/3600}toHMS(){let t=this.time,n=t<0;t=n?-t:t;let s=Math.trunc(t/3600);t=t-s*3600;let c=Math.trunc(t/60),r=t-c*60;return[n,s,c,r]}toString(t){let[n,s,c,r]=this.toHMS(),[a,h]=q(r);return t===0?(a=L(r,0),h=0):h=L(h,t).toString().substr(1),(n?"-":"")+(s+"\u02B0")+(c+"\u1D50")+(a+"\u02E2")+(h||"")}},B0=o=>o*Math.PI/180,k0=o=>o/60*Math.PI/180,_0=o=>o/3600*Math.PI/180,O0=o=>o*180/Math.PI,R0=o=>o*3600*180/Math.PI,Y0=o=>o*240*180/Math.PI;function q(o){let t=Math.trunc(o),n=Math.abs(o-t);return[t,n]}function L(o,t=10){return parseFloat(o.toFixed(t))}var y={Angle:b,HourAngle:J,DMSToDeg:z,degToDMS:F,RA:Y,Time:H,angleFromDeg:B0,angleFromMin:k0,angleFromSec:_0,degFromAngle:O0,secFromAngle:R0,secFromHourAngle:Y0};var N=class{constructor(t,n){this.radius=t,this.flat=n}A(){return this.radius}B(){return this.radius*(1-this.flat)}eccentricity(){return Math.sqrt((2-this.flat)*this.flat)}parallaxConstants(t,n){let s=1-this.flat,c=Math.sin(Math.atan(s*Math.tan(t))),r=Math.cos(Math.atan(s*Math.tan(t))),a=Math.sin(t),h=Math.cos(t),f=n*.001/this.radius,p=c*s+f*a,M=r+f*h;return[p,M]}rho(t){return .9983271+.0016764*Math.cos(2*t)-35e-7*Math.cos(4*t)}radiusAtLatitude(t){let n=Math.sin(t),s=Math.cos(t);return this.A()*s/Math.sqrt(1-(2-this.flat)*this.flat*n*n)}radiusOfCurvature(t){let n=Math.sin(t),s=(2-this.flat)*this.flat;return this.A()*(1-s)/Math.pow(1-s*n*n,1.5)}distance(t,n){let[s,c]=v((t.lat+n.lat)/2),[r,a]=v((t.lat-n.lat)/2),[h,f]=v((t.lon-n.lon)/2),p=r*f+c*h,M=a*f+s*h,x=Math.atan(Math.sqrt(p/M)),P=Math.sqrt(p*M)/x,g=2*x*this.radius,w=(3*P-1)/(2*M),B=(3*P+1)/(2*p);return g*(1+this.flat*(w*s*a-B*c*r))}},F0=new N(6378.14,1/298.257);function v(o){let t=Math.sin(o),n=Math.cos(o);return[t*t,n*n]}var D=class{constructor(t,n){typeof t=="object"&&(n=t.lat,t=t.lon),this.lon=t||0,this.lat=n||0}toEquatorial(t){let[n,s]=e.sincos(t),[c,r]=e.sincos(this.lat),[a,h]=e.sincos(this.lon),f=Math.atan2(a*s-c/r*n,h);f<0&&(f+=2*Math.PI);let p=Math.asin(c*s+r*n*a);return new I(f,p)}},I=class{constructor(t=0,n=0){this.ra=t,this.dec=n}toEcliptic(t){let[n,s]=e.sincos(t),[c,r]=e.sincos(this.ra),[a,h]=e.sincos(this.dec),f=Math.atan2(c*s+a/h*n,r),p=Math.asin(a*s-h*n*c);return new D(f,p)}toHorizontal(t,n){let s=new y.Time(n).rad()-t.lon-this.ra,[c,r]=e.sincos(s),[a,h]=e.sincos(t.lat),[f,p]=e.sincos(this.dec),M=Math.atan2(c,r*a-f/p*h),x=Math.asin(a*f+h*p*r);return new K(M,x)}toGalactic(){let[t,n]=e.sincos(S.ra-this.ra),[s,c]=e.sincos(S.dec),[r,a]=e.sincos(this.dec),h=Math.atan2(t,n*s-r/a*c),f=($+1.5*Math.PI-h)%(2*Math.PI),p=Math.asin(r*s+a*c*n);return new V(f,p)}},K=class{constructor(t=0,n=0){this.az=t,this.alt=n}toEquatorial(t,n){let[s,c]=e.sincos(this.az),[r,a]=e.sincos(this.alt),[h,f]=e.sincos(t.lat),p=Math.atan2(s,c*h+r/a*f),M=e.pmod(new y.Time(n).rad()-t.lon-p,2*Math.PI),x=Math.asin(h*r-f*a*c);return new I(M,x)}},V=class{constructor(t=0,n=0){this.lon=t,this.lat=n}toEquatorial(){let[t,n]=e.sincos(this.lon-$-Math.PI/2),[s,c]=e.sincos(S.dec),[r,a]=e.sincos(this.lat),h=Math.atan2(t,n*s-r/a*c),f=e.pmod(h+S.ra-Math.PI,2*Math.PI),p=Math.asin(r*s+a*c*n);return new I(f,p)}},H0=new I(new y.RA(12,49,0).rad(),27.4*Math.PI/180),S=H0,v0=33*Math.PI/180,$=v0;var et=(function(){let o="d,m,n,f,\u03C9,s0,s1,c0,c1".split(",");return[[0,0,0,0,1,-171996,-174.2,92025,8.9],[-2,0,0,2,2,-13187,-1.6,5736,-3.1],[0,0,0,2,2,-2274,-.2,977,-.5],[0,0,0,0,2,2062,.2,-895,.5],[0,1,0,0,0,1426,-3.4,54,-.1],[0,0,1,0,0,712,.1,-7,0],[-2,1,0,2,2,-517,1.2,224,-.6],[0,0,0,2,1,-386,-.4,200,0],[0,0,1,2,2,-301,0,129,-.1],[-2,-1,0,2,2,217,-.5,-95,.3],[-2,0,1,0,0,-158,0,0,0],[-2,0,0,2,1,129,.1,-70,0],[0,0,-1,2,2,123,0,-53,0],[2,0,0,0,0,63,0,0,0],[0,0,1,0,1,63,.1,-33,0],[2,0,-1,2,2,-59,0,26,0],[0,0,-1,0,1,-58,-.1,32,0],[0,0,1,2,1,-51,0,27,0],[-2,0,2,0,0,48,0,0,0],[0,0,-2,2,1,46,0,-24,0],[2,0,0,2,2,-38,0,16,0],[0,0,2,2,2,-31,0,13,0],[0,0,2,0,0,29,0,0,0],[-2,0,1,2,2,29,0,-12,0],[0,0,0,2,0,26,0,0,0],[-2,0,0,2,0,-22,0,0,0],[0,0,-1,2,1,21,0,-10,0],[0,2,0,0,0,17,-.1,0,0],[2,0,-1,0,1,16,0,-8,0],[-2,2,0,2,2,-16,.1,7,0],[0,1,0,0,1,-15,0,9,0],[-2,0,1,0,1,-13,0,7,0],[0,-1,0,0,1,-12,0,6,0],[0,0,2,-2,0,11,0,0,0],[2,0,-1,2,1,-10,0,5,0],[2,0,1,2,2,-8,0,3,0],[0,1,0,2,2,7,0,-3,0],[-2,1,1,0,0,-7,0,0,0],[0,-1,0,2,2,-7,0,3,0],[2,0,0,2,1,-7,0,3,0],[2,0,1,0,0,6,0,0,0],[-2,0,2,2,2,6,0,-3,0],[-2,0,1,2,1,6,0,-3,0],[2,0,-2,0,1,-6,0,3,0],[2,0,0,0,1,-6,0,3,0],[0,-1,1,0,0,5,0,0,0],[-2,-1,0,2,1,-5,0,3,0],[-2,0,0,0,1,-5,0,3,0],[0,0,2,2,1,-5,0,3,0],[-2,0,2,0,1,4,0,0,0],[-2,1,0,2,1,4,0,0,0],[0,0,1,-2,0,4,0,0,0],[-1,0,1,0,0,-4,0,0,0],[-2,1,0,0,0,-4,0,0,0],[1,0,0,0,0,-4,0,0,0],[0,0,1,2,0,3,0,0,0],[0,0,-2,2,2,-3,0,0,0],[-1,-1,1,0,0,-3,0,0,0],[0,1,1,0,0,-3,0,0,0],[0,-1,1,2,2,-3,0,0,0],[2,-1,-1,2,2,-3,0,0,0],[0,0,3,2,2,-3,0,0,0],[2,-1,0,2,2,-3,0,0,0]].map(n=>{let s={};return o.forEach((c,r)=>{s[c]=n[r]}),s})})();var ut=4.50001688*Math.PI/180,ht=5.19856209*Math.PI/180,lt=.00651966*Math.PI/180;var W=Math.PI/180,l=W/3600,At=[2306.2181*l,1.39656*l,-139e-6*l],It=[2306.2181*l,1.39656*l,-139e-6*l],gt=[2004.3109*l,-.8533*l,-217e-6*l],wt=[2306.2181*l,.30188*l,.017998*l],Lt=[2306.2181*l,1.09468*l,.018203*l],yt=[2004.3109*l,-.42665*l,-.041833*l];var bt=[47.0029*l,-.06603*l,598e-6*l],Jt=[174.876384*W,3289.4789*l,.60622*l],Tt=[5029.0966*l,2.22226*l,-42e-6*l],Ct=[47.0029*l,-.03302*l,6e-5*l],qt=[174.876384*W,-869.8089*l,.03536*l],zt=[5029.0966*l,1.11113*l,-6e-6*l];var{cos:Zt,tan:Qt}=Math;var Ft=20.49552*Math.PI/180/3600;function V0(o){let t=0,n=0,s=0,c=e.J2000Century(o),r=34.35+3034.9057*c,a=50.08+1222.1138*c,h=238.96+144.96*c;for(let f in j){let p=j[f],[M,x]=e.sincos((p.i*r+p.j*a+p.k*h)*Math.PI/180);t+=p.lA*M+p.lB*x,n+=p.bA*M+p.bB*x,s+=p.rA*M+p.rB*x}return t=(t+238.958116+144.96*c)*Math.PI/180,n=(n-3.908239)*Math.PI/180,s+=40.7241346,{lon:t,lat:n,range:s}}function u(o,t,n,s,c,r,a,h,f){this.i=o,this.j=t,this.k=n,this.lA=s,this.lB=c,this.bA=r,this.bB=a,this.rA=h,this.rB=f}var j=[new u(0,0,1,-19.799805,19.850055,-5.452852,-14.974862,6.6865439,6.8951812),new u(0,0,2,.897144,-4.954829,3.527812,1.67279,-1.1827535,-.0332538),new u(0,0,3,.611149,1.211027,-1.050748,.327647,.1593179,-.143889),new u(0,0,4,-.341243,-.189585,.17869,-.292153,-.0018444,.048322),new u(0,0,5,.129287,-.034992,.01865,.10034,-.0065977,-.0085431),new u(0,0,6,-.038164,.030893,-.030697,-.025823,.0031174,-6032e-7),new u(0,1,-1,.020442,-.009987,.004878,.011248,-5794e-7,.0022161),new u(0,1,0,-.004063,-.005071,226e-6,-64e-6,4601e-7,4032e-7),new u(0,1,1,-.006016,-.003336,.00203,-836e-6,-1729e-7,234e-7),new u(0,1,2,-.003956,.003039,69e-6,-604e-6,-415e-7,702e-7),new u(0,1,3,-667e-6,.003572,-247e-6,-567e-6,239e-7,723e-7),new u(0,2,-2,.001276,501e-6,-57e-6,1e-6,67e-7,-67e-7),new u(0,2,-1,.001152,-917e-6,-122e-6,175e-6,1034e-7,-451e-7),new u(0,2,0,63e-5,-.001277,-49e-6,-164e-6,-129e-7,504e-7),new u(1,-1,0,.002571,-459e-6,-197e-6,199e-6,48e-6,-231e-7),new u(1,-1,1,899e-6,-.001449,-25e-6,217e-6,2e-7,-441e-7),new u(1,0,-3,-.001016,.001043,589e-6,-248e-6,-3359e-7,265e-7),new u(1,0,-2,-.002343,-.001012,-269e-6,711e-6,7856e-7,-7832e-7),new u(1,0,-1,.007042,788e-6,185e-6,193e-6,36e-7,.0045763),new u(1,0,0,.001199,-338e-6,315e-6,807e-6,8663e-7,8547e-7),new u(1,0,1,418e-6,-67e-6,-13e-5,-43e-6,-809e-7,-769e-7),new u(1,0,2,12e-5,-274e-6,5e-6,3e-6,263e-7,-144e-7),new u(1,0,3,-6e-5,-159e-6,2e-6,17e-6,-126e-7,32e-7),new u(1,0,4,-82e-6,-29e-6,2e-6,5e-6,-35e-7,-16e-7),new u(1,1,-3,-36e-6,-29e-6,2e-6,3e-6,-19e-7,-4e-7),new u(1,1,-2,-4e-5,7e-6,3e-6,1e-6,-15e-7,8e-7),new u(1,1,-1,-14e-6,22e-6,2e-6,-1e-6,-4e-7,12e-7),new u(1,1,0,4e-6,13e-6,1e-6,-1e-6,5e-7,6e-7),new u(1,1,1,5e-6,2e-6,0,-1e-6,3e-7,1e-7),new u(1,1,3,-1e-6,0,0,0,6e-7,-2e-7),new u(2,0,-6,2e-6,0,0,-2e-6,2e-7,2e-7),new u(2,0,-5,-4e-6,5e-6,2e-6,2e-6,-2e-7,-2e-7),new u(2,0,-4,4e-6,-7e-6,-7e-6,0,14e-7,13e-7),new u(2,0,-3,14e-6,24e-6,1e-5,-8e-6,-63e-7,13e-7),new u(2,0,-2,-49e-6,-34e-6,-3e-6,2e-5,136e-7,-236e-7),new u(2,0,-1,163e-6,-48e-6,6e-6,5e-6,273e-7,1065e-7),new u(2,0,0,9e-6,-24e-6,14e-6,17e-6,251e-7,149e-7),new u(2,0,1,-4e-6,1e-6,-2e-6,0,-25e-7,-9e-7),new u(2,0,2,-3e-6,1e-6,0,0,9e-7,-2e-7),new u(2,0,3,1e-6,3e-6,0,0,-8e-7,7e-7),new u(3,0,-2,-3e-6,-1e-6,0,1e-6,2e-7,-1e-6),new u(3,0,-1,5e-6,-3e-6,0,0,19e-7,35e-7),new u(3,0,0,0,0,1e-6,0,1e-6,3e-7)];export{Q as meanNode,S0 as meanPerigee,q0 as moonPosition,V0 as plutoHelio,E0 as trueNode};
/*! Bundled license information:

astronomia/src/base.js:
  (**
   * @copyright 2013 Sonia Keys
   * @copyright 2016 commenthol
   * @license MIT
   * @module base
   *)

astronomia/src/moonposition.js:
  (**
   * @copyright 2013 Sonia Keys
   * @copyright 2016 commenthol
   * @license MIT
   * @module moonposition
   *)

astronomia/src/sexagesimal.js:
  (**
   * @copyright 2013 Sonia Keys
   * @copyright 2016 commenthol
   * @license MIT
   * @module sexagesimal
   *)

astronomia/src/globe.js:
  (**
   * @copyright 2013 Sonia Keys
   * @copyright 2016 commenthol
   * @license MIT
   * @module globe
   *)

astronomia/src/coord.js:
  (**
   * @copyright 2013 Sonia Keys
   * @copyright 2016 commenthol
   * @license MIT
   * @module coord
   *)

astronomia/src/nutation.js:
  (**
   * @copyright 2013 Sonia Keys
   * @copyright 2016 commenthol
   * @license MIT
   * @module nutation
   *)

astronomia/src/elementequinox.js:
  (**
   * @copyright 2013 Sonia Keys
   * @copyright 2016 commenthol
   * @license MIT
   * @module elementequinox
   *)

astronomia/src/precess.js:
  (**
   * @copyright 2013 Sonia Keys
   * @copyright 2016 commenthol
   * @license MIT
   * @module precess
   *)

astronomia/src/planetposition.js:
  (**
   * @copyright 2013 Sonia Keys
   * @copyright 2016 commenthol
   * @license MIT
   * @module planetposition
   *)

astronomia/src/solar.js:
  (**
   * @copyright 2013 Sonia Keys
   * @copyright 2016 commenthol
   * @license MIT
   * @module solar
   *)

astronomia/src/apparent.js:
  (**
   * @copyright 2013 Sonia Keys
   * @copyright 2016 commenthol
   * @license MIT
   * @module apparent
   *)

astronomia/src/iterate.js:
  (**
   * @copyright 2013 Sonia Keys
   * @copyright 2016 commenthol
   * @license MIT
   * @module iterate
   *)

astronomia/src/kepler.js:
  (**
   * @copyright 2013 Sonia Keys
   * @copyright 2016 commenthol
   * @license MIT
   * @module kepler
   *)

astronomia/src/solarxyz.js:
  (**
   * @copyright 2013 Sonia Keys
   * @copyright 2016 commenthol
   * @license MIT
   * @module solarxyz
   *)

astronomia/src/elliptic.js:
  (**
   * @copyright 2013 Sonia Keys
   * @copyright 2016 commenthol
   * @license MIT
   * @module elliptic
   *)

astronomia/src/pluto.js:
  (**
   * @copyright 2013 Sonia Keys
   * @copyright 2016 commenthol
   * @license MIT
   * @module pluto
   *)
*/
