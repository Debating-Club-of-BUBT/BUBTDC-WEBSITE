// BUBTDC Certificate Generator (admin panel). A4 landscape, 300 DPI.
import { getApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getFirestore, doc, setDoc, getDoc, getDocs, collection } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

// QR library (qrcode-generator), bundled so the QR never depends on a second file.
var qrcode=function(){var t=function(t,r){var e=t,n=g[r],o=null,i=0,a=null,u=[],f={},c=function(t,r){o=function(t){for(var r=new Array(t),e=0;e<t;e+=1){r[e]=new Array(t);for(var n=0;n<t;n+=1)r[e][n]=null}return r}(i=4*e+17),l(0,0),l(i-7,0),l(0,i-7),s(),h(),d(t,r),e>=7&&v(t),null==a&&(a=p(e,n,u)),w(a,r)},l=function(t,r){for(var e=-1;e<=7;e+=1)if(!(t+e<=-1||i<=t+e))for(var n=-1;n<=7;n+=1)r+n<=-1||i<=r+n||(o[t+e][r+n]=0<=e&&e<=6&&(0==n||6==n)||0<=n&&n<=6&&(0==e||6==e)||2<=e&&e<=4&&2<=n&&n<=4)},h=function(){for(var t=8;t<i-8;t+=1)null==o[t][6]&&(o[t][6]=t%2==0);for(var r=8;r<i-8;r+=1)null==o[6][r]&&(o[6][r]=r%2==0)},s=function(){for(var t=B.getPatternPosition(e),r=0;r<t.length;r+=1)for(var n=0;n<t.length;n+=1){var i=t[r],a=t[n];if(null==o[i][a])for(var u=-2;u<=2;u+=1)for(var f=-2;f<=2;f+=1)o[i+u][a+f]=-2==u||2==u||-2==f||2==f||0==u&&0==f}},v=function(t){for(var r=B.getBCHTypeNumber(e),n=0;n<18;n+=1){var a=!t&&1==(r>>n&1);o[Math.floor(n/3)][n%3+i-8-3]=a}for(n=0;n<18;n+=1){a=!t&&1==(r>>n&1);o[n%3+i-8-3][Math.floor(n/3)]=a}},d=function(t,r){for(var e=n<<3|r,a=B.getBCHTypeInfo(e),u=0;u<15;u+=1){var f=!t&&1==(a>>u&1);u<6?o[u][8]=f:u<8?o[u+1][8]=f:o[i-15+u][8]=f}for(u=0;u<15;u+=1){f=!t&&1==(a>>u&1);u<8?o[8][i-u-1]=f:u<9?o[8][15-u-1+1]=f:o[8][15-u-1]=f}o[i-8][8]=!t},w=function(t,r){for(var e=-1,n=i-1,a=7,u=0,f=B.getMaskFunction(r),c=i-1;c>0;c-=2)for(6==c&&(c-=1);;){for(var g=0;g<2;g+=1)if(null==o[n][c-g]){var l=!1;u<t.length&&(l=1==(t[u]>>>a&1)),f(n,c-g)&&(l=!l),o[n][c-g]=l,-1==(a-=1)&&(u+=1,a=7)}if((n+=e)<0||i<=n){n-=e,e=-e;break}}},p=function(t,r,e){for(var n=A.getRSBlocks(t,r),o=b(),i=0;i<e.length;i+=1){var a=e[i];o.put(a.getMode(),4),o.put(a.getLength(),B.getLengthInBits(a.getMode(),t)),a.write(o)}var u=0;for(i=0;i<n.length;i+=1)u+=n[i].dataCount;if(o.getLengthInBits()>8*u)throw"code length overflow. ("+o.getLengthInBits()+">"+8*u+")";for(o.getLengthInBits()+4<=8*u&&o.put(0,4);o.getLengthInBits()%8!=0;)o.putBit(!1);for(;!(o.getLengthInBits()>=8*u||(o.put(236,8),o.getLengthInBits()>=8*u));)o.put(17,8);return function(t,r){for(var e=0,n=0,o=0,i=new Array(r.length),a=new Array(r.length),u=0;u<r.length;u+=1){var f=r[u].dataCount,c=r[u].totalCount-f;n=Math.max(n,f),o=Math.max(o,c),i[u]=new Array(f);for(var g=0;g<i[u].length;g+=1)i[u][g]=255&t.getBuffer()[g+e];e+=f;var l=B.getErrorCorrectPolynomial(c),h=k(i[u],l.getLength()-1).mod(l);for(a[u]=new Array(l.getLength()-1),g=0;g<a[u].length;g+=1){var s=g+h.getLength()-a[u].length;a[u][g]=s>=0?h.getAt(s):0}}var v=0;for(g=0;g<r.length;g+=1)v+=r[g].totalCount;var d=new Array(v),w=0;for(g=0;g<n;g+=1)for(u=0;u<r.length;u+=1)g<i[u].length&&(d[w]=i[u][g],w+=1);for(g=0;g<o;g+=1)for(u=0;u<r.length;u+=1)g<a[u].length&&(d[w]=a[u][g],w+=1);return d}(o,n)};f.addData=function(t,r){var e=null;switch(r=r||"Byte"){case"Numeric":e=M(t);break;case"Alphanumeric":e=x(t);break;case"Byte":e=m(t);break;case"Kanji":e=L(t);break;default:throw"mode:"+r}u.push(e),a=null},f.isDark=function(t,r){if(t<0||i<=t||r<0||i<=r)throw t+","+r;return o[t][r]},f.getModuleCount=function(){return i},f.make=function(){if(e<1){for(var t=1;t<40;t++){for(var r=A.getRSBlocks(t,n),o=b(),i=0;i<u.length;i++){var a=u[i];o.put(a.getMode(),4),o.put(a.getLength(),B.getLengthInBits(a.getMode(),t)),a.write(o)}var g=0;for(i=0;i<r.length;i++)g+=r[i].dataCount;if(o.getLengthInBits()<=8*g)break}e=t}c(!1,function(){for(var t=0,r=0,e=0;e<8;e+=1){c(!0,e);var n=B.getLostPoint(f);(0==e||t>n)&&(t=n,r=e)}return r}())},f.createTableTag=function(t,r){t=t||2;var e="";e+='<table style="',e+=" border-width: 0px; border-style: none;",e+=" border-collapse: collapse;",e+=" padding: 0px; margin: "+(r=void 0===r?4*t:r)+"px;",e+='">',e+="<tbody>";for(var n=0;n<f.getModuleCount();n+=1){e+="<tr>";for(var o=0;o<f.getModuleCount();o+=1)e+='<td style="',e+=" border-width: 0px; border-style: none;",e+=" border-collapse: collapse;",e+=" padding: 0px; margin: 0px;",e+=" width: "+t+"px;",e+=" height: "+t+"px;",e+=" background-color: ",e+=f.isDark(n,o)?"#000000":"#ffffff",e+=";",e+='"/>';e+="</tr>"}return e+="</tbody>",e+="</table>"},f.createSvgTag=function(t,r,e,n){var o={};"object"==typeof arguments[0]&&(t=(o=arguments[0]).cellSize,r=o.margin,e=o.alt,n=o.title),t=t||2,r=void 0===r?4*t:r,(e="string"==typeof e?{text:e}:e||{}).text=e.text||null,e.id=e.text?e.id||"qrcode-description":null,(n="string"==typeof n?{text:n}:n||{}).text=n.text||null,n.id=n.text?n.id||"qrcode-title":null;var i,a,u,c,g=f.getModuleCount()*t+2*r,l="";for(c="l"+t+",0 0,"+t+" -"+t+",0 0,-"+t+"z ",l+='<svg version="1.1" xmlns="http://www.w3.org/2000/svg"',l+=o.scalable?"":' width="'+g+'px" height="'+g+'px"',l+=' viewBox="0 0 '+g+" "+g+'" ',l+=' preserveAspectRatio="xMinYMin meet"',l+=n.text||e.text?' role="img" aria-labelledby="'+y([n.id,e.id].join(" ").trim())+'"':"",l+=">",l+=n.text?'<title id="'+y(n.id)+'">'+y(n.text)+"</title>":"",l+=e.text?'<description id="'+y(e.id)+'">'+y(e.text)+"</description>":"",l+='<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>',l+='<path d="',a=0;a<f.getModuleCount();a+=1)for(u=a*t+r,i=0;i<f.getModuleCount();i+=1)f.isDark(a,i)&&(l+="M"+(i*t+r)+","+u+c);return l+='" stroke="transparent" fill="black"/>',l+="</svg>"},f.createDataURL=function(t,r){t=t||2,r=void 0===r?4*t:r;var e=f.getModuleCount()*t+2*r,n=r,o=e-r;return I(e,e,function(r,e){if(n<=r&&r<o&&n<=e&&e<o){var i=Math.floor((r-n)/t),a=Math.floor((e-n)/t);return f.isDark(a,i)?0:1}return 1})},f.createImgTag=function(t,r,e){t=t||2,r=void 0===r?4*t:r;var n=f.getModuleCount()*t+2*r,o="";return o+="<img",o+=' src="',o+=f.createDataURL(t,r),o+='"',o+=' width="',o+=n,o+='"',o+=' height="',o+=n,o+='"',e&&(o+=' alt="',o+=y(e),o+='"'),o+="/>"};var y=function(t){for(var r="",e=0;e<t.length;e+=1){var n=t.charAt(e);switch(n){case"<":r+="&lt;";break;case">":r+="&gt;";break;case"&":r+="&amp;";break;case'"':r+="&quot;";break;default:r+=n}}return r};return f.createASCII=function(t,r){if((t=t||1)<2)return function(t){t=void 0===t?2:t;var r,e,n,o,i,a=1*f.getModuleCount()+2*t,u=t,c=a-t,g={"██":"█","█ ":"▀"," █":"▄","  ":" "},l={"██":"▀","█ ":"▀"," █":" ","  ":" "},h="";for(r=0;r<a;r+=2){for(n=Math.floor((r-u)/1),o=Math.floor((r+1-u)/1),e=0;e<a;e+=1)i="█",u<=e&&e<c&&u<=r&&r<c&&f.isDark(n,Math.floor((e-u)/1))&&(i=" "),u<=e&&e<c&&u<=r+1&&r+1<c&&f.isDark(o,Math.floor((e-u)/1))?i+=" ":i+="█",h+=t<1&&r+1>=c?l[i]:g[i];h+="\n"}return a%2&&t>0?h.substring(0,h.length-a-1)+Array(a+1).join("▀"):h.substring(0,h.length-1)}(r);t-=1,r=void 0===r?2*t:r;var e,n,o,i,a=f.getModuleCount()*t+2*r,u=r,c=a-r,g=Array(t+1).join("██"),l=Array(t+1).join("  "),h="",s="";for(e=0;e<a;e+=1){for(o=Math.floor((e-u)/t),s="",n=0;n<a;n+=1)i=1,u<=n&&n<c&&u<=e&&e<c&&f.isDark(o,Math.floor((n-u)/t))&&(i=0),s+=i?g:l;for(o=0;o<t;o+=1)h+=s+"\n"}return h.substring(0,h.length-1)},f.renderTo2dContext=function(t,r){r=r||2;for(var e=f.getModuleCount(),n=0;n<e;n++)for(var o=0;o<e;o++)t.fillStyle=f.isDark(n,o)?"black":"white",t.fillRect(n*r,o*r,r,r)},f};t.stringToBytes=(t.stringToBytesFuncs={default:function(t){for(var r=[],e=0;e<t.length;e+=1){var n=t.charCodeAt(e);r.push(255&n)}return r}}).default,t.createStringToBytes=function(t,r){var e=function(){for(var e=S(t),n=function(){var t=e.read();if(-1==t)throw"eof";return t},o=0,i={};;){var a=e.read();if(-1==a)break;var u=n(),f=n()<<8|n();i[String.fromCharCode(a<<8|u)]=f,o+=1}if(o!=r)throw o+" != "+r;return i}(),n="?".charCodeAt(0);return function(t){for(var r=[],o=0;o<t.length;o+=1){var i=t.charCodeAt(o);if(i<128)r.push(i);else{var a=e[t.charAt(o)];"number"==typeof a?(255&a)==a?r.push(a):(r.push(a>>>8),r.push(255&a)):r.push(n)}}return r}};var r,e,n,o,i,a=1,u=2,f=4,c=8,g={L:1,M:0,Q:3,H:2},l=0,h=1,s=2,v=3,d=4,w=5,p=6,y=7,B=(r=[[],[6,18],[6,22],[6,26],[6,30],[6,34],[6,22,38],[6,24,42],[6,26,46],[6,28,50],[6,30,54],[6,32,58],[6,34,62],[6,26,46,66],[6,26,48,70],[6,26,50,74],[6,30,54,78],[6,30,56,82],[6,30,58,86],[6,34,62,90],[6,28,50,72,94],[6,26,50,74,98],[6,30,54,78,102],[6,28,54,80,106],[6,32,58,84,110],[6,30,58,86,114],[6,34,62,90,118],[6,26,50,74,98,122],[6,30,54,78,102,126],[6,26,52,78,104,130],[6,30,56,82,108,134],[6,34,60,86,112,138],[6,30,58,86,114,142],[6,34,62,90,118,146],[6,30,54,78,102,126,150],[6,24,50,76,102,128,154],[6,28,54,80,106,132,158],[6,32,58,84,110,136,162],[6,26,54,82,110,138,166],[6,30,58,86,114,142,170]],e=1335,n=7973,i=function(t){for(var r=0;0!=t;)r+=1,t>>>=1;return r},(o={}).getBCHTypeInfo=function(t){for(var r=t<<10;i(r)-i(e)>=0;)r^=e<<i(r)-i(e);return 21522^(t<<10|r)},o.getBCHTypeNumber=function(t){for(var r=t<<12;i(r)-i(n)>=0;)r^=n<<i(r)-i(n);return t<<12|r},o.getPatternPosition=function(t){return r[t-1]},o.getMaskFunction=function(t){switch(t){case l:return function(t,r){return(t+r)%2==0};case h:return function(t,r){return t%2==0};case s:return function(t,r){return r%3==0};case v:return function(t,r){return(t+r)%3==0};case d:return function(t,r){return(Math.floor(t/2)+Math.floor(r/3))%2==0};case w:return function(t,r){return t*r%2+t*r%3==0};case p:return function(t,r){return(t*r%2+t*r%3)%2==0};case y:return function(t,r){return(t*r%3+(t+r)%2)%2==0};default:throw"bad maskPattern:"+t}},o.getErrorCorrectPolynomial=function(t){for(var r=k([1],0),e=0;e<t;e+=1)r=r.multiply(k([1,C.gexp(e)],0));return r},o.getLengthInBits=function(t,r){if(1<=r&&r<10)switch(t){case a:return 10;case u:return 9;case f:case c:return 8;default:throw"mode:"+t}else if(r<27)switch(t){case a:return 12;case u:return 11;case f:return 16;case c:return 10;default:throw"mode:"+t}else{if(!(r<41))throw"type:"+r;switch(t){case a:return 14;case u:return 13;case f:return 16;case c:return 12;default:throw"mode:"+t}}},o.getLostPoint=function(t){for(var r=t.getModuleCount(),e=0,n=0;n<r;n+=1)for(var o=0;o<r;o+=1){for(var i=0,a=t.isDark(n,o),u=-1;u<=1;u+=1)if(!(n+u<0||r<=n+u))for(var f=-1;f<=1;f+=1)o+f<0||r<=o+f||0==u&&0==f||a==t.isDark(n+u,o+f)&&(i+=1);i>5&&(e+=3+i-5)}for(n=0;n<r-1;n+=1)for(o=0;o<r-1;o+=1){var c=0;t.isDark(n,o)&&(c+=1),t.isDark(n+1,o)&&(c+=1),t.isDark(n,o+1)&&(c+=1),t.isDark(n+1,o+1)&&(c+=1),0!=c&&4!=c||(e+=3)}for(n=0;n<r;n+=1)for(o=0;o<r-6;o+=1)t.isDark(n,o)&&!t.isDark(n,o+1)&&t.isDark(n,o+2)&&t.isDark(n,o+3)&&t.isDark(n,o+4)&&!t.isDark(n,o+5)&&t.isDark(n,o+6)&&(e+=40);for(o=0;o<r;o+=1)for(n=0;n<r-6;n+=1)t.isDark(n,o)&&!t.isDark(n+1,o)&&t.isDark(n+2,o)&&t.isDark(n+3,o)&&t.isDark(n+4,o)&&!t.isDark(n+5,o)&&t.isDark(n+6,o)&&(e+=40);var g=0;for(o=0;o<r;o+=1)for(n=0;n<r;n+=1)t.isDark(n,o)&&(g+=1);return e+=Math.abs(100*g/r/r-50)/5*10},o),C=function(){for(var t=new Array(256),r=new Array(256),e=0;e<8;e+=1)t[e]=1<<e;for(e=8;e<256;e+=1)t[e]=t[e-4]^t[e-5]^t[e-6]^t[e-8];for(e=0;e<255;e+=1)r[t[e]]=e;var n={glog:function(t){if(t<1)throw"glog("+t+")";return r[t]},gexp:function(r){for(;r<0;)r+=255;for(;r>=256;)r-=255;return t[r]}};return n}();function k(t,r){if(void 0===t.length)throw t.length+"/"+r;var e=function(){for(var e=0;e<t.length&&0==t[e];)e+=1;for(var n=new Array(t.length-e+r),o=0;o<t.length-e;o+=1)n[o]=t[o+e];return n}(),n={getAt:function(t){return e[t]},getLength:function(){return e.length},multiply:function(t){for(var r=new Array(n.getLength()+t.getLength()-1),e=0;e<n.getLength();e+=1)for(var o=0;o<t.getLength();o+=1)r[e+o]^=C.gexp(C.glog(n.getAt(e))+C.glog(t.getAt(o)));return k(r,0)},mod:function(t){if(n.getLength()-t.getLength()<0)return n;for(var r=C.glog(n.getAt(0))-C.glog(t.getAt(0)),e=new Array(n.getLength()),o=0;o<n.getLength();o+=1)e[o]=n.getAt(o);for(o=0;o<t.getLength();o+=1)e[o]^=C.gexp(C.glog(t.getAt(o))+r);return k(e,0).mod(t)}};return n}var A=function(){var t=[[1,26,19],[1,26,16],[1,26,13],[1,26,9],[1,44,34],[1,44,28],[1,44,22],[1,44,16],[1,70,55],[1,70,44],[2,35,17],[2,35,13],[1,100,80],[2,50,32],[2,50,24],[4,25,9],[1,134,108],[2,67,43],[2,33,15,2,34,16],[2,33,11,2,34,12],[2,86,68],[4,43,27],[4,43,19],[4,43,15],[2,98,78],[4,49,31],[2,32,14,4,33,15],[4,39,13,1,40,14],[2,121,97],[2,60,38,2,61,39],[4,40,18,2,41,19],[4,40,14,2,41,15],[2,146,116],[3,58,36,2,59,37],[4,36,16,4,37,17],[4,36,12,4,37,13],[2,86,68,2,87,69],[4,69,43,1,70,44],[6,43,19,2,44,20],[6,43,15,2,44,16],[4,101,81],[1,80,50,4,81,51],[4,50,22,4,51,23],[3,36,12,8,37,13],[2,116,92,2,117,93],[6,58,36,2,59,37],[4,46,20,6,47,21],[7,42,14,4,43,15],[4,133,107],[8,59,37,1,60,38],[8,44,20,4,45,21],[12,33,11,4,34,12],[3,145,115,1,146,116],[4,64,40,5,65,41],[11,36,16,5,37,17],[11,36,12,5,37,13],[5,109,87,1,110,88],[5,65,41,5,66,42],[5,54,24,7,55,25],[11,36,12,7,37,13],[5,122,98,1,123,99],[7,73,45,3,74,46],[15,43,19,2,44,20],[3,45,15,13,46,16],[1,135,107,5,136,108],[10,74,46,1,75,47],[1,50,22,15,51,23],[2,42,14,17,43,15],[5,150,120,1,151,121],[9,69,43,4,70,44],[17,50,22,1,51,23],[2,42,14,19,43,15],[3,141,113,4,142,114],[3,70,44,11,71,45],[17,47,21,4,48,22],[9,39,13,16,40,14],[3,135,107,5,136,108],[3,67,41,13,68,42],[15,54,24,5,55,25],[15,43,15,10,44,16],[4,144,116,4,145,117],[17,68,42],[17,50,22,6,51,23],[19,46,16,6,47,17],[2,139,111,7,140,112],[17,74,46],[7,54,24,16,55,25],[34,37,13],[4,151,121,5,152,122],[4,75,47,14,76,48],[11,54,24,14,55,25],[16,45,15,14,46,16],[6,147,117,4,148,118],[6,73,45,14,74,46],[11,54,24,16,55,25],[30,46,16,2,47,17],[8,132,106,4,133,107],[8,75,47,13,76,48],[7,54,24,22,55,25],[22,45,15,13,46,16],[10,142,114,2,143,115],[19,74,46,4,75,47],[28,50,22,6,51,23],[33,46,16,4,47,17],[8,152,122,4,153,123],[22,73,45,3,74,46],[8,53,23,26,54,24],[12,45,15,28,46,16],[3,147,117,10,148,118],[3,73,45,23,74,46],[4,54,24,31,55,25],[11,45,15,31,46,16],[7,146,116,7,147,117],[21,73,45,7,74,46],[1,53,23,37,54,24],[19,45,15,26,46,16],[5,145,115,10,146,116],[19,75,47,10,76,48],[15,54,24,25,55,25],[23,45,15,25,46,16],[13,145,115,3,146,116],[2,74,46,29,75,47],[42,54,24,1,55,25],[23,45,15,28,46,16],[17,145,115],[10,74,46,23,75,47],[10,54,24,35,55,25],[19,45,15,35,46,16],[17,145,115,1,146,116],[14,74,46,21,75,47],[29,54,24,19,55,25],[11,45,15,46,46,16],[13,145,115,6,146,116],[14,74,46,23,75,47],[44,54,24,7,55,25],[59,46,16,1,47,17],[12,151,121,7,152,122],[12,75,47,26,76,48],[39,54,24,14,55,25],[22,45,15,41,46,16],[6,151,121,14,152,122],[6,75,47,34,76,48],[46,54,24,10,55,25],[2,45,15,64,46,16],[17,152,122,4,153,123],[29,74,46,14,75,47],[49,54,24,10,55,25],[24,45,15,46,46,16],[4,152,122,18,153,123],[13,74,46,32,75,47],[48,54,24,14,55,25],[42,45,15,32,46,16],[20,147,117,4,148,118],[40,75,47,7,76,48],[43,54,24,22,55,25],[10,45,15,67,46,16],[19,148,118,6,149,119],[18,75,47,31,76,48],[34,54,24,34,55,25],[20,45,15,61,46,16]],r=function(t,r){var e={};return e.totalCount=t,e.dataCount=r,e},e={};return e.getRSBlocks=function(e,n){var o=function(r,e){switch(e){case g.L:return t[4*(r-1)+0];case g.M:return t[4*(r-1)+1];case g.Q:return t[4*(r-1)+2];case g.H:return t[4*(r-1)+3];default:return}}(e,n);if(void 0===o)throw"bad rs block @ typeNumber:"+e+"/errorCorrectionLevel:"+n;for(var i=o.length/3,a=[],u=0;u<i;u+=1)for(var f=o[3*u+0],c=o[3*u+1],l=o[3*u+2],h=0;h<f;h+=1)a.push(r(c,l));return a},e}(),b=function(){var t=[],r=0,e={getBuffer:function(){return t},getAt:function(r){var e=Math.floor(r/8);return 1==(t[e]>>>7-r%8&1)},put:function(t,r){for(var n=0;n<r;n+=1)e.putBit(1==(t>>>r-n-1&1))},getLengthInBits:function(){return r},putBit:function(e){var n=Math.floor(r/8);t.length<=n&&t.push(0),e&&(t[n]|=128>>>r%8),r+=1}};return e},M=function(t){var r=a,e=t,n={getMode:function(){return r},getLength:function(t){return e.length},write:function(t){for(var r=e,n=0;n+2<r.length;)t.put(o(r.substring(n,n+3)),10),n+=3;n<r.length&&(r.length-n==1?t.put(o(r.substring(n,n+1)),4):r.length-n==2&&t.put(o(r.substring(n,n+2)),7))}},o=function(t){for(var r=0,e=0;e<t.length;e+=1)r=10*r+i(t.charAt(e));return r},i=function(t){if("0"<=t&&t<="9")return t.charCodeAt(0)-"0".charCodeAt(0);throw"illegal char :"+t};return n},x=function(t){var r=u,e=t,n={getMode:function(){return r},getLength:function(t){return e.length},write:function(t){for(var r=e,n=0;n+1<r.length;)t.put(45*o(r.charAt(n))+o(r.charAt(n+1)),11),n+=2;n<r.length&&t.put(o(r.charAt(n)),6)}},o=function(t){if("0"<=t&&t<="9")return t.charCodeAt(0)-"0".charCodeAt(0);if("A"<=t&&t<="Z")return t.charCodeAt(0)-"A".charCodeAt(0)+10;switch(t){case" ":return 36;case"$":return 37;case"%":return 38;case"*":return 39;case"+":return 40;case"-":return 41;case".":return 42;case"/":return 43;case":":return 44;default:throw"illegal char :"+t}};return n},m=function(r){var e=f,n=t.stringToBytes(r),o={getMode:function(){return e},getLength:function(t){return n.length},write:function(t){for(var r=0;r<n.length;r+=1)t.put(n[r],8)}};return o},L=function(r){var e=c,n=t.stringToBytesFuncs.SJIS;if(!n)throw"sjis not supported.";!function(){var t=n("友");if(2!=t.length||38726!=(t[0]<<8|t[1]))throw"sjis not supported."}();var o=n(r),i={getMode:function(){return e},getLength:function(t){return~~(o.length/2)},write:function(t){for(var r=o,e=0;e+1<r.length;){var n=(255&r[e])<<8|255&r[e+1];if(33088<=n&&n<=40956)n-=33088;else{if(!(57408<=n&&n<=60351))throw"illegal char at "+(e+1)+"/"+n;n-=49472}n=192*(n>>>8&255)+(255&n),t.put(n,13),e+=2}if(e<r.length)throw"illegal char at "+(e+1)}};return i},D=function(){var t=[],r={writeByte:function(r){t.push(255&r)},writeShort:function(t){r.writeByte(t),r.writeByte(t>>>8)},writeBytes:function(t,e,n){e=e||0,n=n||t.length;for(var o=0;o<n;o+=1)r.writeByte(t[o+e])},writeString:function(t){for(var e=0;e<t.length;e+=1)r.writeByte(t.charCodeAt(e))},toByteArray:function(){return t},toString:function(){var r="";r+="[";for(var e=0;e<t.length;e+=1)e>0&&(r+=","),r+=t[e];return r+="]"}};return r},S=function(t){var r=t,e=0,n=0,o=0,i={read:function(){for(;o<8;){if(e>=r.length){if(0==o)return-1;throw"unexpected end of file./"+o}var t=r.charAt(e);if(e+=1,"="==t)return o=0,-1;t.match(/^\s$/)||(n=n<<6|a(t.charCodeAt(0)),o+=6)}var i=n>>>o-8&255;return o-=8,i}},a=function(t){if(65<=t&&t<=90)return t-65;if(97<=t&&t<=122)return t-97+26;if(48<=t&&t<=57)return t-48+52;if(43==t)return 62;if(47==t)return 63;throw"c:"+t};return i},I=function(t,r,e){for(var n=function(t,r){var e=t,n=r,o=new Array(t*r),i={setPixel:function(t,r,n){o[r*e+t]=n},write:function(t){t.writeString("GIF87a"),t.writeShort(e),t.writeShort(n),t.writeByte(128),t.writeByte(0),t.writeByte(0),t.writeByte(0),t.writeByte(0),t.writeByte(0),t.writeByte(255),t.writeByte(255),t.writeByte(255),t.writeString(","),t.writeShort(0),t.writeShort(0),t.writeShort(e),t.writeShort(n),t.writeByte(0);var r=a(2);t.writeByte(2);for(var o=0;r.length-o>255;)t.writeByte(255),t.writeBytes(r,o,255),o+=255;t.writeByte(r.length-o),t.writeBytes(r,o,r.length-o),t.writeByte(0),t.writeString(";")}},a=function(t){for(var r=1<<t,e=1+(1<<t),n=t+1,i=u(),a=0;a<r;a+=1)i.add(String.fromCharCode(a));i.add(String.fromCharCode(r)),i.add(String.fromCharCode(e));var f,c,g,l=D(),h=(f=l,c=0,g=0,{write:function(t,r){if(t>>>r!=0)throw"length over";for(;c+r>=8;)f.writeByte(255&(t<<c|g)),r-=8-c,t>>>=8-c,g=0,c=0;g|=t<<c,c+=r},flush:function(){c>0&&f.writeByte(g)}});h.write(r,n);var s=0,v=String.fromCharCode(o[s]);for(s+=1;s<o.length;){var d=String.fromCharCode(o[s]);s+=1,i.contains(v+d)?v+=d:(h.write(i.indexOf(v),n),i.size()<4095&&(i.size()==1<<n&&(n+=1),i.add(v+d)),v=d)}return h.write(i.indexOf(v),n),h.write(e,n),h.flush(),l.toByteArray()},u=function(){var t={},r=0,e={add:function(n){if(e.contains(n))throw"dup key:"+n;t[n]=r,r+=1},size:function(){return r},indexOf:function(r){return t[r]},contains:function(r){return void 0!==t[r]}};return e};return i}(t,r),o=0;o<r;o+=1)for(var i=0;i<t;i+=1)n.setPixel(i,o,e(i,o));var a=D();n.write(a);for(var u=function(){var t=0,r=0,e=0,n="",o={},i=function(t){n+=String.fromCharCode(a(63&t))},a=function(t){if(t<0);else{if(t<26)return 65+t;if(t<52)return t-26+97;if(t<62)return t-52+48;if(62==t)return 43;if(63==t)return 47}throw"n:"+t};return o.writeByte=function(n){for(t=t<<8|255&n,r+=8,e+=1;r>=6;)i(t>>>r-6),r-=6},o.flush=function(){if(r>0&&(i(t<<6-r),t=0,r=0),e%3!=0)for(var o=3-e%3,a=0;a<o;a+=1)n+="="},o.toString=function(){return n},o}(),f=a.toByteArray(),c=0;c<f.length;c+=1)u.writeByte(f[c]);return u.flush(),"data:image/gif;base64,"+u};return t}();qrcode.stringToBytesFuncs["UTF-8"]=function(t){return function(t){for(var r=[],e=0;e<t.length;e++){var n=t.charCodeAt(e);n<128?r.push(n):n<2048?r.push(192|n>>6,128|63&n):n<55296||n>=57344?r.push(224|n>>12,128|n>>6&63,128|63&n):(e++,n=65536+((1023&n)<<10|1023&t.charCodeAt(e)),r.push(240|n>>18,128|n>>12&63,128|n>>6&63,128|63&n))}return r}(t)},function(t){"function"==typeof define&&define.amd?define([],t):"object"==typeof exports&&(module.exports=t())}(function(){return qrcode});
const root = document.getElementById('admin-certificate-manager');
const W = 3508, H = 2480, BLUE = '#1F5FA8', PURPLE = '#87449A', GREEN = '#8DC63F', INK = '#14213D';
const KEY = 'bubtdc_cert_assets_v2';
const toast = (m, t = 'success') => window.showToast?.(m, t);
const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' });
let store = {};
try { store = JSON.parse(localStorage.getItem(KEY) || localStorage.getItem('bubtdc_cert_assets_v1')) || {}; } catch (_) {}
const signers = store.signers || [{ name: 'Chief Moderator', title: 'Debating Club of BUBT' }, { name: 'President', title: 'Debating Club of BUBT' }];
const images = {}, sigCache = new Map();
signers.forEach((x, i) => { x.sig ||= store['sig' + i]; });
let bulk = false, active = 0;
const one = ['Md. Example Student', '21225103001', 'CSE', '48', '1'];
const rows = [['Ayesha Rahman', '22235103012', 'CSE', '50', '2'], ['Tanvir Ahmed', '22235103013', 'CSE', '50', '1']];
const HEADS = ['Full Name', 'Student ID', 'Department', 'Intake', 'Section'];
const sigImage = src => {
  if (!src) return null;
  if (!sigCache.has(src)) { const im = new Image(); im.onload = () => draw(); im.src = src; sigCache.set(src, im); }
  const im = sigCache.get(src); return im.complete && im.width ? im : null;
};
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ ...store, signers })); } catch (_) {} };

const field = (id, label, value = '', type = 'text') => `<label>${label}<input id="cg-${id}" type="${type}" value="${value}"></label>`;
const select = (id, label, list) => `<label>${label}<select id="cg-${id}">${list.map(v => `<option>${v}</option>`).join('')}</select></label>`;
const file = (id, label) => `<label>${label}<input id="cg-${id}" type="file" accept="image/png,image/jpeg,image/webp"></label>`;

root.innerHTML = `<style>
#admin-certificate-manager{--bg:#0d121f;--in:#080c17;--bd:#1e293b;--tx:#f8fafc;--mu:#8e9bb0;--bl:#0284c7;color:var(--tx)}
.admin-light #admin-certificate-manager{--bg:#fff;--in:#f8fafc;--bd:#e2e8f0;--tx:#0f172a;--mu:#64748b}
#admin-certificate-manager :not(i){font-family:'Plus Jakarta Sans',Inter,sans-serif;box-sizing:border-box}
#admin-certificate-manager [hidden]{display:none!important}
#admin-certificate-manager .tabs{display:flex;gap:4px;width:max-content;margin:0 0 20px auto;padding:5px;border:1px solid var(--bd);border-radius:8px}
#admin-certificate-manager .cg{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:28px;align-items:start}
#admin-certificate-manager .c{display:grid;gap:16px;background:var(--bg);border:1px solid var(--bd);border-radius:8px;padding:24px;margin-bottom:28px}
#admin-certificate-manager h3{margin:0;font-size:1.2rem;font-weight:800;color:var(--tx)}
#admin-certificate-manager small{color:var(--mu);font-size:.8rem}
#admin-certificate-manager label{display:grid;gap:8px;font-size:.82rem;font-weight:700;color:var(--mu)}
#admin-certificate-manager :is(input,select,textarea){width:100%;min-height:46px;margin:0;padding:10px 14px;background:var(--in);border:1px solid var(--bd);border-radius:6px;color:var(--tx);font-size:.95rem;font-weight:500}
#admin-certificate-manager :is(input,select,textarea):focus-visible{outline:2px solid var(--bl)}
#admin-certificate-manager :is(button,.up){display:inline-flex;align-items:center;justify-content:center;gap:8px;width:auto;margin:0;padding:10px 16px;border-radius:6px;border:1px solid var(--bl);background:var(--bl);color:#fff;font-size:.88rem;font-weight:700;cursor:pointer}
#admin-certificate-manager :is(.ghost,.up){background:var(--in);border-color:var(--bd);color:var(--tx)}
#admin-certificate-manager .tabs button{border-color:transparent}
#admin-certificate-manager .tabs button:not(.ghost){outline:2px solid #fff;outline-offset:-2px}
#admin-certificate-manager .r{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:14px}
#admin-certificate-manager #cg-csv{display:grid;gap:10px}
#admin-certificate-manager .info{display:grid;grid-template-columns:1fr 1fr;gap:16px}
#admin-certificate-manager .info label:first-child{grid-column:1/-1}
#admin-certificate-manager .cols{display:grid;grid-template-columns:2fr 1.4fr 1.1fr .7fr .7fr;gap:8px}
#admin-certificate-manager .logos{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
#admin-certificate-manager .row{background:var(--in);border:1px solid var(--bd);border-radius:6px;padding:18px;margin-bottom:14px;display:grid;gap:12px;align-content:start;justify-items:start}
#admin-certificate-manager .row :is(.r,.cols){width:100%}
#admin-certificate-manager .logos .row{margin:0}
#admin-certificate-manager .row.on{border-color:var(--bl)}
#admin-certificate-manager .row header,#admin-certificate-manager .head{display:flex;justify-content:space-between;align-items:center;gap:10px;width:100%;flex-wrap:wrap}
#admin-certificate-manager .row header{color:var(--mu);font-weight:700;cursor:pointer}
#admin-certificate-manager .row [data-pick] span,#admin-certificate-manager .row[class] header[data-pick]{color:#38bdf8}
#admin-certificate-manager .row header button{background:none;border:0;color:#f43f5e;padding:4px}
#admin-certificate-manager canvas{width:100%;height:auto;background:#fff;border:1px solid var(--bd);border-radius:4px}
#admin-certificate-manager .side{position:sticky;top:6rem}
#admin-certificate-manager .side button{min-height:52px;font-size:1rem}
#admin-certificate-manager #cg-jpg{background:var(--in);border-color:var(--bd);color:var(--tx)}
@media(max-width:1000px){#admin-certificate-manager .cg{grid-template-columns:1fr}#admin-certificate-manager .side{position:static}}
@media(max-width:600px){#admin-certificate-manager :is(.cols,.logos,.info){grid-template-columns:1fr}}
</style>
<div class="tabs"><button type="button" id="cg-tab-single">Single</button><button type="button" id="cg-tab-bulk" class="ghost">Bulk</button></div>
<div class="cg"><div>
<div class="c"><h3>Event & Certificate Details</h3>
 ${field('event', 'Event name', 'BUBT Intra-University Debate Championship 2026')}
 <div class="r">${select('type', 'Certificate For', ['Appreciation', 'Achievement', 'Participation', 'Excellence'])}
 ${select('role', 'Recipient Role', ['Participant', 'Champion', 'Runner-up', 'Best Speaker', 'Adjudicator', 'Organizer', 'Volunteer'])}
 ${field('date', 'Issue date', today, 'date')}</div>
 <label>Custom Statement (Optional, leave blank for auto-generated text)<textarea id="cg-custom" rows="3" placeholder="Override the recognition sentence if needed..."></textarea></label></div>
<div class="c"><h3>Import Recipients</h3>
 <label>From club members: name, ID, department or intake (blank = all approved)<input id="cg-filter"></label>
 <div class="r"><button type="button" id="cg-members"><i class="fa-solid fa-users"></i>Import members</button><button type="button" id="cg-opencsv" class="ghost"><i class="fa-solid fa-file-csv"></i>Import CSV</button><button type="button" id="cg-template" class="ghost"><i class="fa-solid fa-download"></i>CSV template</button></div></div>
<div class="c" id="cg-single"><h3>Recipient Information</h3><div class="info">${HEADS.map((h, i) => `<label>${h}<input data-one="${i}"></label>`).join('')}</div></div>
<div class="c" id="cg-bulkbox" hidden><h3 id="cg-count"></h3>
 <div class="r"><button type="button" id="cg-csvbtn" class="ghost">Paste / Import CSV</button><button type="button" id="cg-add">+ Add row</button></div>
 <div id="cg-csv" hidden><textarea id="cg-paste" rows="5" placeholder="Name, Student ID, Department, Intake, Section"></textarea><input id="cg-csvfile" type="file" accept=".csv,.txt"><button type="button" id="cg-import">Import list</button></div>
 <div id="cg-rows"></div></div>
<div class="c"><h3>Logos & Branding</h3><div class="logos">
 <div class="row"><b>BUBT Logo</b><small id="cg-state-bubt"></small><button type="button" class="ghost" data-clear="bubt" hidden><i class="fa-solid fa-trash"></i>Remove</button><label class="up"><i class="fa-solid fa-upload"></i>Upload<input id="cg-bubt" type="file" accept="image/*" hidden></label></div>
 <div class="row"><b>Debating Club Logo</b><small id="cg-state-club"></small><button type="button" class="ghost" data-clear="club" hidden><i class="fa-solid fa-trash"></i>Remove</button><select id="cg-clubpick"><option value="assets/Logo/logo-512.png">Full logo</option><option value="assets/Logo/bubtdc-membership-logo.png">Membership logo</option></select><label class="up"><i class="fa-solid fa-upload"></i>Custom<input id="cg-club" type="file" accept="image/*" hidden></label></div>
 <div class="row"><b>Event Logo (Optional)</b><small id="cg-state-elogo"></small><button type="button" class="ghost" data-clear="elogo" hidden><i class="fa-solid fa-trash"></i>Remove</button><label class="up"><i class="fa-solid fa-upload"></i>Upload<input id="cg-elogo" type="file" accept="image/*" hidden></label></div>
 </div></div>
<div class="c"><div class="head"><h3>Signatories & Signatures (PNG)</h3><button type="button" id="cg-addsign">+ Add Signatory</button></div><div id="cg-signers"></div></div>
</div>
<div class="side c"><h3>Live Certificate Preview</h3><small>300 DPI A4 Landscape (3508 × 2480 px) · v8</small><canvas id="cg-canvas" width="${W}" height="${H}"></canvas>
 <div class="r"><button type="button" id="cg-jpg">Download JPG</button><button type="button" id="cg-pdf">Download PDF</button></div>
 <small id="cg-note"></small><small id="cg-status" role="status"></small></div></div>`;

const $ = id => root.querySelector('#cg-' + id);
const load = (key, src) => { if (!src) return; const im = new Image(); im.onload = () => { images[key] = im; logoState(); draw(); }; im.src = src; };
load('club', store.club || 'assets/Logo/logo-512.png');
if (!store.noBubt) load('bubt', 'assets/Logo/bubt-logo.png');
['bubt', 'elogo'].forEach(k => load(k, store[k]));

function people() { return bulk ? rows : [one]; }

function logoState() {
  ['bubt', 'club', 'elogo'].forEach(k => {
    const own = k === 'club' ? !!store.club : !!images[k];
    $('state-' + k).textContent = own ? 'Logo added' : k === 'club' ? 'Default logo' : 'None uploaded';
    root.querySelector(`[data-clear="${k}"]`).hidden = !own;
  });
}
function renderRows() {
  $('count').textContent = `Bulk recipients (${rows.length})`;
  $('rows').innerHTML = rows.map((_, r) => `<div class="row${r === active ? ' on' : ''}"><header data-pick="${r}"><span>Recipient #${r + 1} ${r === active ? '(previewing)' : '- click to preview'}</span><button type="button" class="ghost" data-del="${r}" aria-label="Delete">✕</button></header><div class="cols">${HEADS.map((h, i) => `<input data-row="${r}" data-col="${i}" placeholder="${h}" aria-label="${h}">`).join('')}</div></div>`).join('');
  root.querySelectorAll('[data-row]').forEach(el => { el.value = rows[el.dataset.row][el.dataset.col] || ''; });
}
function renderSigners() {
  $('signers').innerHTML = signers.map((x, i) => `<div class="row"><header><span>Provider #${i + 1}</span><button type="button" class="ghost" data-unsign="${i}" aria-label="Delete"><i class="fa-solid fa-trash"></i></button></header><div class="r"><input data-sign="${i}" data-key="name" placeholder="Name"><input data-sign="${i}" data-key="title" placeholder="Designation"><label class="up"><i class="fa-regular fa-image"></i>${x.sig ? 'Change Signature PNG' : 'Upload Signature PNG'}<input type="file" accept="image/png" data-sigfile="${i}" hidden></label>${x.sig ? `<button type="button" class="ghost" data-nosig="${i}">Remove signature</button>` : ''}</div></div>`).join('');
  root.querySelectorAll('[data-sign]').forEach(el => { el.value = signers[el.dataset.sign][el.dataset.key]; });
}
function setMode(next) {
  bulk = next; active = 0;
  $('single').hidden = bulk; $('bulkbox').hidden = !bulk;
  $('tab-single').className = bulk ? 'ghost' : ''; $('tab-bulk').className = bulk ? '' : 'ghost';
  renderRows(); labels(); draw();
}
function labels() {
  const n = rows.filter(p => p[0].trim()).length;
  $('tab-bulk').textContent = `Bulk (${rows.length})`;
  $('jpg').innerHTML = '<i class="fa-solid fa-download"></i>' + (bulk ? `Bulk HQ JPGs (${n})` : 'Export HQ JPG');
  $('pdf').innerHTML = '<i class="fa-solid fa-file-pdf"></i>' + (bulk ? 'Bulk Multi-Page PDF' : 'Export HQ PDF');
  $('note').textContent = bulk ? `Multi-Page PDF combines all ${n} certificates into a single print-ready file.` : '';
}
// Drops the two example rows (and blank rows) before real people are added.
function addPeople(list) {
  const keep = rows.filter(p => p.join('') && !/^2223510301[23]$/.test(p[1]));
  rows.splice(0, rows.length, ...keep, ...list);
  $('csv').hidden = true; $('paste').value = ''; setMode(true);
  toast(`${list.length} recipient(s) imported`);
}
function importList(raw) {
  const table = raw.replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim()).map(l => l.split(l.includes('\t') ? '\t' : /,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(v => v.trim().replace(/^"|"$/g, '')));
  let map = [0, 1, 2, 3, 4];
  if (table[0]?.some(v => /^(applicant |full )?name$/i.test(v))) {
    const head = table.shift();
    map = [/name$/i, /^(student )?id$/i, /^dep/i, /intake|batch/i, /^section$/i].map(re => head.findIndex(v => re.test(v)));
  }
  const list = table.map(v => map.map(i => v[i] || '')).filter(p => p[0]);
  if (!list.length) return toast('The list is empty', 'error');
  addPeople(list);
}
let memberCache;
async function members() {
  memberCache ||= (await getDocs(collection(getFirestore(getApp()), 'members'))).docs.map(d => d.data());
  return memberCache;
}
const toPerson = m => [m.name, m.student_id, m.department, m.intake, m.section].map(v => String(v ?? ''));
async function importMembers() {
  const q = $('filter').value.trim().toLowerCase();
  try {
    const list = (await members()).filter(m => q ? toPerson(m).some(v => v.toLowerCase().includes(q)) : String(m.status).toLowerCase() === 'approved').map(toPerson).filter(p => p[0]);
    if (!list.length) return toast('No matching members found', 'error');
    addPeople(list);
  } catch (e) { console.error(e); toast('Could not load members: ' + (e.code || e.message), 'error'); }
}
// Single mode: typing a member's Student ID fills in the rest.
root.addEventListener('change', async e => {
  if (e.target.dataset.one !== '1') return;
  const id = e.target.value.trim();
  const m = id && (await members().catch(() => [])).find(x => String(x.student_id) === id);
  if (!m) return;
  toPerson(m).forEach((v, i) => { if (v) { one[i] = v; root.querySelector(`[data-one="${i}"]`).value = v; } });
  draw();
});

async function certId(p) {
  const raw = [$('event').value, $('type').value, $('role').value, $('date').value, ...p].join('|');
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
  return 'BUBTDC-' + [...new Uint8Array(hash)].slice(0, 6).map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}

function text(c, str, x, y, size, { color = INK, weight = 400, font = '"Plus Jakarta Sans", sans-serif', max = 2900 } = {}) {
  c.font = `${weight} ${size}px ${font}`;
  while (c.measureText(str).width > max && size > 20) c.font = `${weight} ${size -= 4}px ${font}`;
  c.fillStyle = color; c.textAlign = 'center'; c.fillText(str, x, y);
}
function image(c, im, x, y, w, h) {
  if (!im) return;
  const s = Math.min(w / im.width, h / im.height);
  c.drawImage(im, x + (w - im.width * s) / 2, y + (h - im.height * s) / 2, im.width * s, im.height * s);
}
async function draw(p = people()[active] || one, canvas = $('canvas')) {
  const id = await certId(p);
  const c = canvas.getContext('2d');
  const [name, sid, dept, intake, section] = p.map(v => (v || '').trim());
  const type = $('type').value, role = $('role').value, event = $('event').value;
  const grey = '#5b6577', mid = W / 2;
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
  c.fillStyle = BLUE; c.fillRect(0, 0, W, 34); c.fillRect(0, H - 34, W, 34);
  c.strokeStyle = '#d5e3f3'; c.lineWidth = 6; c.strokeRect(110, 110, W - 220, H - 220);
  c.strokeStyle = BLUE; c.lineWidth = 4; c.strokeRect(138, 138, W - 276, H - 276);
  image(c, images.bubt, 220, 190, 420, 250);
  const club = images.club;
  if (club?.src.includes('logo-512')) c.drawImage(club, 60, 90, 392, 320, W - 640, 175, 380, 310);
  else image(c, club, W - 720, 190, 500, 280);
  image(c, images.elogo, 220, 460, 420, 220);
  text(c, 'BANGLADESH UNIVERSITY OF BUSINESS AND TECHNOLOGY', mid, 270, 62, { weight: 700, max: 2000 });
  text(c, 'DEBATING CLUB OF BUBT', mid, 362, 50, { weight: 700, color: BLUE });
  text(c, `CERTIFICATE OF ${type.toUpperCase()}`, mid, 610, 124, { weight: 800 });
  c.fillStyle = BLUE; c.fillRect(mid - 220, 655, 440, 10);
  text(c, 'THIS CERTIFICATE IS PROUDLY PRESENTED TO', mid, 765, 44, { color: grey });
  text(c, name || 'Recipient Name', mid, 915, 140, { weight: 800, color: '#123a6b' });
  c.fillStyle = '#d5e3f3'; c.fillRect(mid - 750, 965, 1500, 5);
  const meta = [['Student ID', sid], ['Department', dept], ['Intake', intake], ['Section', section]].filter(m => m[1]).map(m => m.join(': ')).join('   •   ');
  text(c, meta, mid, 1050, 42, { color: BLUE, weight: 700 });
  const statement = $('custom').value.trim() || `In sincere appreciation of active participation and enthusiastic engagement as ${/^[AEIOU]/.test(role) ? 'an' : 'a'} ${role} in “${event}”, organized by the Debating Club of BUBT.`;
  const lines = [''];
  c.font = '48px "Plus Jakarta Sans", sans-serif';
  statement.split(/\s+/).forEach(word => {
    const next = (lines.at(-1) + ' ' + word).trim();
    if (c.measureText(next).width > 2600 && lines.at(-1)) lines.push(word); else lines[lines.length - 1] = next;
  });
  lines.slice(0, 3).forEach((l, i) => text(c, l, mid, 1160 + i * 70, 48, { color: grey }));
  const date = new Date($('date').value || today).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });
  text(c, `Issued on ${date}`, mid, 1400, 40, { color: grey });
  {
    const q = qrcode(0, 'M');
    q.addData(`${/^(localhost|127\.|$)/.test(location.hostname) ? 'https://bubtdcweb.vercel.app' : location.origin}/?verify=${id}`); q.make();
    const n = q.getModuleCount(), cell = Math.floor(300 / n), x0 = (W - n * cell) / 2;
    c.fillStyle = INK;
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) c.fillRect(x0 + k * cell, 1460 + r * cell, cell, cell);
    text(c, 'SCAN TO VERIFY', mid, 1810, 34, { color: grey, weight: 700 });
    text(c, id, mid, 1860, 30, { color: grey });
  }
  const xs = [[1000], [1000, 2508], [700, 1754, 2808], [560, 1355, 2150, 2950]][signers.length - 1] || [];
  signers.forEach((x, i) => {
    image(c, sigImage(x.sig), xs[i] - 300, 1900, 600, 190);
    c.fillStyle = INK; c.fillRect(xs[i] - 300, 2100, 600, 4);
    text(c, x.name, xs[i], 2170, 46, { weight: 700, max: 700 });
    text(c, x.title, xs[i], 2230, 36, { color: grey, max: 700 });
  });
  return { id, record: { name, studentId: sid || '', event, type, role, date: $('date').value } };
}

// Minimal PDF writer: one full-page A4 JPEG per page.
function makePdf(jpegs) {
  const parts = [], offsets = []; let size = 0;
  const push = d => { const b = typeof d === 'string' ? new TextEncoder().encode(d) : d; parts.push(b); size += b.length; };
  const obj = (n, body, stream) => {
    offsets[n] = size; push(`${n} 0 obj\n${body}\n`);
    if (stream) { push('stream\n'); push(stream); push('\nendstream\n'); }
    push('endobj\n');
  };
  push('%PDF-1.4\n');
  obj(1, '<</Type/Catalog/Pages 2 0 R>>');
  obj(2, `<</Type/Pages/Count ${jpegs.length}/Kids[${jpegs.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}]>>`);
  jpegs.forEach((jpg, i) => {
    const n = 3 + i * 3, draw = 'q 841.89 0 0 595.28 0 0 cm /I Do Q';
    obj(n, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 841.89 595.28]/Resources<</XObject<</I ${n + 2} 0 R>>>>/Contents ${n + 1} 0 R>>`);
    obj(n + 1, `<</Length ${draw.length}>>`, draw);
    obj(n + 2, `<</Type/XObject/Subtype/Image/Width ${W}/Height ${H}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>`, jpg);
  });
  const xref = size, total = offsets.length;
  push(`xref\n0 ${total}\n0000000000 65535 f \n${offsets.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${total}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}
function download(blob, name) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

async function exportAll(kind) {
  const list = people().filter(p => p[0]);
  if (!list.length) return toast('Enter a recipient name', 'error');
  const buttons = [$('jpg'), $('pdf')]; buttons.forEach(b => b.disabled = true);
  const off = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const jpegs = []; let failed = '';
  try {
    await document.fonts.ready;
    for (const [i, p] of list.entries()) {
      $('status').textContent = `Generating ${i + 1} / ${list.length}...`;
      const { id, record } = await draw(p, off);
      await setDoc(doc(getFirestore(getApp()), 'publicSiteData', 'cert_' + id), { ...record, studentId: record.studentId.replace(/.(?=.{3})/g, '*') }, { merge: true }).catch(e => { failed = e.code || e.message; });
      const blob = await new Promise(r => off.toBlob(r, 'image/jpeg', .94));
      if (kind === 'jpg') download(blob, `${p[0]} - ${id}.jpg`);
      else jpegs.push(new Uint8Array(await blob.arrayBuffer()));
    }
    if (kind === 'pdf') download(makePdf(jpegs), 'BUBTDC-certificates.pdf');
    window.bubtdcTrack?.({ type: 'Certificate', recipient: list[0][0] + (list.length > 1 ? ` (+${list.length - 1} more)` : ''), event: $('event').value, format: kind.toUpperCase(), count: list.length });
    $('status').textContent = failed ? `Downloaded, but verification was not saved (${failed}). Please download again.` : `${list.length} certificate ready.`;
  } catch (e) {
    console.error(e);
    $('status').textContent = 'Export failed: ' + e.message;
  } finally { buttons.forEach(b => b.disabled = false); }
}

const readFile = (f, done, asText) => { const r = new FileReader(); r.onload = () => done(r.result); asText ? r.readAsText(f) : r.readAsDataURL(f); };
root.addEventListener('input', e => {
  const t = e.target, d = t.dataset, f = t.files?.[0];
  if (t.id === 'cg-clubpick') { delete store.club; save(); logoState(); return load('club', t.value); }
  if (t.id === 'cg-paste' || t.id === 'cg-filter') return;
  if (f) {
    if (t.id === 'cg-csvfile') return readFile(f, importList, true);
    return readFile(f, url => {
      t.value = '';
      if (d.sigfile) { signers[d.sigfile].sig = url; renderSigners(); } else { const key = t.id.slice(3); store[key] = url; if (key === 'bubt') delete store.noBubt; load(key, url); }
      save(); draw();
    });
  }
  if (d.one) one[d.one] = t.value;
  if (d.row) { rows[d.row][d.col] = t.value; active = +d.row; labels(); }
  if (d.sign) { signers[d.sign][d.key] = t.value; save(); }
  draw();
});
root.addEventListener('click', async e => {
  const b = e.target.closest('button'), head = e.target.closest('[data-pick]');
  if (b?.dataset.del) { rows.splice(b.dataset.del, 1); if (!rows.length) rows.push(['', '', '', '', '']); active = 0; }
  else if (b?.dataset.clear) {
    const k = b.dataset.clear; delete store[k]; if (k === 'bubt') store.noBubt = true;
    delete images[k]; save(); if (k === 'club') load('club', $('clubpick').value); logoState(); return void draw();
  }
  else if (b?.dataset.nosig) { delete signers[b.dataset.nosig].sig; delete store['sig' + b.dataset.nosig]; save(); renderSigners(); }
  else if (b?.dataset.unsign) { signers.splice(b.dataset.unsign, 1); save(); renderSigners(); }
  else if (head) active = +head.dataset.pick;
  else if (b?.id === 'cg-add') active = rows.push(['', '', '', '', '']) - 1;
  else if (b?.id === 'cg-addsign') { if (signers.length >= 4) return toast('Maximum 4 signatories', 'error'); signers.push({ name: '', title: '' }); save(); renderSigners(); }
  else if (b?.id === 'cg-tab-single' || b?.id === 'cg-tab-bulk') return setMode(b.id === 'cg-tab-bulk');
  else if (b?.id === 'cg-csvbtn') return void ($('csv').hidden = !$('csv').hidden);
  else if (b?.id === 'cg-import') return importList($('paste').value);
  else if (b?.id === 'cg-members') return importMembers();
  else if (b?.id === 'cg-opencsv') { setMode(true); $('csv').hidden = false; return $('csv').scrollIntoView({ block: 'center' }); }
  else if (b?.id === 'cg-template') return download(new Blob(['Name,Student ID,Department,Intake,Section\n'], { type: 'text/csv' }), 'certificate-recipients.csv');
  else return;
  renderRows(); labels(); draw();
});
$('jpg').onclick = () => exportAll('jpg');
$('pdf').onclick = () => exportAll('pdf');
one.forEach((v, i) => { root.querySelector(`[data-one="${i}"]`).value = v; });
renderSigners(); renderRows(); labels(); logoState();
document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;700;800&display=swap">');
document.fonts.load('800 100px "Plus Jakarta Sans"').finally(() => draw());
document.addEventListener('click', e => { if (e.target.closest?.('[data-admin-panel="certificates"]')) draw(); });

// Public check page: opened by the QR code as /?verify=ID
const VERIFY_CSS = `#bv{position:fixed;inset:0;z-index:2147483647;overflow:auto;background:#eef2f8;color:#14213d;padding:24px 14px;font-family:'Plus Jakarta Sans',Inter,system-ui,sans-serif;text-align:center}
#bv *{box-sizing:border-box;font-family:inherit}
#bv main{max-width:520px;margin:auto;background:#fff;border:1px solid #dbe3ef;border-radius:16px;overflow:hidden;box-shadow:0 18px 50px #14213d1f}
#bv .top{padding:22px 20px 16px;border-top:8px solid #1f5fa8;border-bottom:1px solid #e6ecf5}
#bv .top img{display:block;margin:0 auto 4px;width:104px;height:104px;object-fit:contain}
#bv .top b{display:block;font-size:1.05rem;font-weight:800;color:#14213d}
#bv small{color:#64748b;font-size:.78rem}
#bv .status{padding:22px 20px;background:var(--soft,#f1f5f9)}
#bv .seal{width:64px;height:64px;margin:0 auto 10px;border-radius:50%;display:grid;place-items:center;background:var(--tone,#64748b);color:#fff;font-size:2rem;font-weight:800;box-shadow:0 0 0 8px #fff}
#bv h1{margin:0 0 4px;font-size:1.25rem;font-weight:800;color:var(--tone,#14213d)}
#bv .who{padding:22px 20px 0}
#bv .who h2{margin:4px 0;font-size:1.6rem;font-weight:800;color:#123a6b;overflow-wrap:anywhere}
#bv dl{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:0;padding:20px;text-align:left}
#bv dl div{background:#f8fafc;border:1px solid #e6ecf5;border-radius:10px;padding:10px 12px}
#bv dl div.wide{grid-column:1/-1}
#bv dt{font-size:.72rem;color:#64748b}
#bv dd{margin:3px 0 0;font-weight:700;font-size:.92rem;color:#14213d;overflow-wrap:anywhere}
#bv footer{padding:16px 20px 22px;border-top:1px solid #e6ecf5}
#bv a{display:block;margin-top:12px;padding:12px;border-radius:10px;background:#1f5fa8;color:#fff;font-weight:700;text-decoration:none}
@media(max-width:420px){#bv dl{grid-template-columns:1fr}}`;
async function showVerify(raw) {
  const id = raw.trim().toUpperCase();
  const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text, ...props });
  const box = el('div', '', { id: 'bv' });
  box.innerHTML = `<style>${VERIFY_CSS}</style><main>
<div class="top"><img src="assets/Logo/logo-192.png" alt=""><b>Debating Club of BUBT</b><small>Bangladesh University of Business and Technology</small></div>
<div class="status" role="status"><div class="seal">…</div><h1>Checking certificate</h1><small>Please wait</small></div>
<div class="who" hidden></div><dl hidden></dl>
<footer><small>Official certificate verification</small><a href="/">Visit club website</a></footer></main>`;
  document.body.append(box);
  const q = sel => box.querySelector(sel);
  const state = (mark, title, note, tone, soft) => {
    q('.status').style.cssText = `--tone:${tone};--soft:${soft}`;
    q('.seal').textContent = mark; q('h1').textContent = title; q('.status small').textContent = note;
  };
  const bad = (title, note) => state('✕', title, note, '#b91c1c', '#fef2f2');
  try {
    const snap = /^BUBTDC-[0-9A-F]{12}$/.test(id) && await getDoc(doc(getFirestore(getApp()), 'publicSiteData', 'cert_' + id));
    if (!snap || !snap.exists()) return bad('Certificate not found', `No certificate is registered with ID ${id || '(empty)'}.`);
    const d = snap.data();
    state('✓', 'Verified certificate', 'This certificate was issued by the Debating Club of BUBT.', '#15803d', '#f0fdf4');
    q('.who').hidden = false;
    q('.who').append(el('small', 'Awarded to'), el('h2', d.name), el('small', `Certificate of ${d.type}`));
    const issued = d.date ? new Date(d.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '';
    q('dl').hidden = false;
    [['Event', d.event, 'wide'], ['Role', d.role], ['Issue date', issued], ['Student ID', d.studentId], ['Certificate ID', id]].forEach(([k, v, cls]) => {
      if (!v) return;
      const item = el('div', '', { className: cls || '' });
      item.append(el('dt', k), el('dd', v)); q('dl').append(item);
    });
  } catch (e) { console.error(e); bad('Could not check right now', 'Check your internet connection and scan again.'); }
}
const verifyId = new URLSearchParams(location.search).get('verify');
if (verifyId !== null) showVerify(verifyId);
