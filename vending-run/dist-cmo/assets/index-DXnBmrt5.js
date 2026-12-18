(function(){const t=document.createElement("link").relList;if(t&&t.supports&&t.supports("modulepreload"))return;for(const a of document.querySelectorAll('link[rel="modulepreload"]'))r(a);new MutationObserver(a=>{for(const o of a)if(o.type==="childList")for(const i of o.addedNodes)i.tagName==="LINK"&&i.rel==="modulepreload"&&r(i)}).observe(document,{childList:!0,subtree:!0});function n(a){const o={};return a.integrity&&(o.integrity=a.integrity),a.referrerPolicy&&(o.referrerPolicy=a.referrerPolicy),a.crossOrigin==="use-credentials"?o.credentials="include":a.crossOrigin==="anonymous"?o.credentials="omit":o.credentials="same-origin",o}function r(a){if(a.ep)return;a.ep=!0;const o=n(a);fetch(a.href,o)}})();var Yu={exports:{}},Vi={},Qu={exports:{}},q={};/**
 * @license React
 * react.production.min.js
 *
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */var bo=Symbol.for("react.element"),dm=Symbol.for("react.portal"),cm=Symbol.for("react.fragment"),hm=Symbol.for("react.strict_mode"),um=Symbol.for("react.profiler"),pm=Symbol.for("react.provider"),fm=Symbol.for("react.context"),mm=Symbol.for("react.forward_ref"),gm=Symbol.for("react.suspense"),vm=Symbol.for("react.memo"),xm=Symbol.for("react.lazy"),Ac=Symbol.iterator;function wm(e){return e===null||typeof e!="object"?null:(e=Ac&&e[Ac]||e["@@iterator"],typeof e=="function"?e:null)}var qu={isMounted:function(){return!1},enqueueForceUpdate:function(){},enqueueReplaceState:function(){},enqueueSetState:function(){}},Zu=Object.assign,Ju={};function fa(e,t,n){this.props=e,this.context=t,this.refs=Ju,this.updater=n||qu}fa.prototype.isReactComponent={};fa.prototype.setState=function(e,t){if(typeof e!="object"&&typeof e!="function"&&e!=null)throw Error("setState(...): takes an object of state variables to update or a function which returns an object of state variables.");this.updater.enqueueSetState(this,e,t,"setState")};fa.prototype.forceUpdate=function(e){this.updater.enqueueForceUpdate(this,e,"forceUpdate")};function ep(){}ep.prototype=fa.prototype;function md(e,t,n){this.props=e,this.context=t,this.refs=Ju,this.updater=n||qu}var gd=md.prototype=new ep;gd.constructor=md;Zu(gd,fa.prototype);gd.isPureReactComponent=!0;var Lc=Array.isArray,tp=Object.prototype.hasOwnProperty,vd={current:null},np={key:!0,ref:!0,__self:!0,__source:!0};function rp(e,t,n){var r,a={},o=null,i=null;if(t!=null)for(r in t.ref!==void 0&&(i=t.ref),t.key!==void 0&&(o=""+t.key),t)tp.call(t,r)&&!np.hasOwnProperty(r)&&(a[r]=t[r]);var l=arguments.length-2;if(l===1)a.children=n;else if(1<l){for(var d=Array(l),u=0;u<l;u++)d[u]=arguments[u+2];a.children=d}if(e&&e.defaultProps)for(r in l=e.defaultProps,l)a[r]===void 0&&(a[r]=l[r]);return{$$typeof:bo,type:e,key:o,ref:i,props:a,_owner:vd.current}}function ym(e,t){return{$$typeof:bo,type:e.type,key:t,ref:e.ref,props:e.props,_owner:e._owner}}function xd(e){return typeof e=="object"&&e!==null&&e.$$typeof===bo}function bm(e){var t={"=":"=0",":":"=2"};return"$"+e.replace(/[=:]/g,function(n){return t[n]})}var Oc=/\/+/g;function fs(e,t){return typeof e=="object"&&e!==null&&e.key!=null?bm(""+e.key):t.toString(36)}function ei(e,t,n,r,a){var o=typeof e;(o==="undefined"||o==="boolean")&&(e=null);var i=!1;if(e===null)i=!0;else switch(o){case"string":case"number":i=!0;break;case"object":switch(e.$$typeof){case bo:case dm:i=!0}}if(i)return i=e,a=a(i),e=r===""?"."+fs(i,0):r,Lc(a)?(n="",e!=null&&(n=e.replace(Oc,"$&/")+"/"),ei(a,t,n,"",function(u){return u})):a!=null&&(xd(a)&&(a=ym(a,n+(!a.key||i&&i.key===a.key?"":(""+a.key).replace(Oc,"$&/")+"/")+e)),t.push(a)),1;if(i=0,r=r===""?".":r+":",Lc(e))for(var l=0;l<e.length;l++){o=e[l];var d=r+fs(o,l);i+=ei(o,t,n,d,a)}else if(d=wm(e),typeof d=="function")for(e=d.call(e),l=0;!(o=e.next()).done;)o=o.value,d=r+fs(o,l++),i+=ei(o,t,n,d,a);else if(o==="object")throw t=String(e),Error("Objects are not valid as a React child (found: "+(t==="[object Object]"?"object with keys {"+Object.keys(e).join(", ")+"}":t)+"). If you meant to render a collection of children, use an array instead.");return i}function _o(e,t,n){if(e==null)return e;var r=[],a=0;return ei(e,r,"","",function(o){return t.call(n,o,a++)}),r}function km(e){if(e._status===-1){var t=e._result;t=t(),t.then(function(n){(e._status===0||e._status===-1)&&(e._status=1,e._result=n)},function(n){(e._status===0||e._status===-1)&&(e._status=2,e._result=n)}),e._status===-1&&(e._status=0,e._result=t)}if(e._status===1)return e._result.default;throw e._result}var ot={current:null},ti={transition:null},Em={ReactCurrentDispatcher:ot,ReactCurrentBatchConfig:ti,ReactCurrentOwner:vd};function ap(){throw Error("act(...) is not supported in production builds of React.")}q.Children={map:_o,forEach:function(e,t,n){_o(e,function(){t.apply(this,arguments)},n)},count:function(e){var t=0;return _o(e,function(){t++}),t},toArray:function(e){return _o(e,function(t){return t})||[]},only:function(e){if(!xd(e))throw Error("React.Children.only expected to receive a single React element child.");return e}};q.Component=fa;q.Fragment=cm;q.Profiler=um;q.PureComponent=md;q.StrictMode=hm;q.Suspense=gm;q.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED=Em;q.act=ap;q.cloneElement=function(e,t,n){if(e==null)throw Error("React.cloneElement(...): The argument must be a React element, but you passed "+e+".");var r=Zu({},e.props),a=e.key,o=e.ref,i=e._owner;if(t!=null){if(t.ref!==void 0&&(o=t.ref,i=vd.current),t.key!==void 0&&(a=""+t.key),e.type&&e.type.defaultProps)var l=e.type.defaultProps;for(d in t)tp.call(t,d)&&!np.hasOwnProperty(d)&&(r[d]=t[d]===void 0&&l!==void 0?l[d]:t[d])}var d=arguments.length-2;if(d===1)r.children=n;else if(1<d){l=Array(d);for(var u=0;u<d;u++)l[u]=arguments[u+2];r.children=l}return{$$typeof:bo,type:e.type,key:a,ref:o,props:r,_owner:i}};q.createContext=function(e){return e={$$typeof:fm,_currentValue:e,_currentValue2:e,_threadCount:0,Provider:null,Consumer:null,_defaultValue:null,_globalName:null},e.Provider={$$typeof:pm,_context:e},e.Consumer=e};q.createElement=rp;q.createFactory=function(e){var t=rp.bind(null,e);return t.type=e,t};q.createRef=function(){return{current:null}};q.forwardRef=function(e){return{$$typeof:mm,render:e}};q.isValidElement=xd;q.lazy=function(e){return{$$typeof:xm,_payload:{_status:-1,_result:e},_init:km}};q.memo=function(e,t){return{$$typeof:vm,type:e,compare:t===void 0?null:t}};q.startTransition=function(e){var t=ti.transition;ti.transition={};try{e()}finally{ti.transition=t}};q.unstable_act=ap;q.useCallback=function(e,t){return ot.current.useCallback(e,t)};q.useContext=function(e){return ot.current.useContext(e)};q.useDebugValue=function(){};q.useDeferredValue=function(e){return ot.current.useDeferredValue(e)};q.useEffect=function(e,t){return ot.current.useEffect(e,t)};q.useId=function(){return ot.current.useId()};q.useImperativeHandle=function(e,t,n){return ot.current.useImperativeHandle(e,t,n)};q.useInsertionEffect=function(e,t){return ot.current.useInsertionEffect(e,t)};q.useLayoutEffect=function(e,t){return ot.current.useLayoutEffect(e,t)};q.useMemo=function(e,t){return ot.current.useMemo(e,t)};q.useReducer=function(e,t,n){return ot.current.useReducer(e,t,n)};q.useRef=function(e){return ot.current.useRef(e)};q.useState=function(e){return ot.current.useState(e)};q.useSyncExternalStore=function(e,t,n){return ot.current.useSyncExternalStore(e,t,n)};q.useTransition=function(){return ot.current.useTransition()};q.version="18.3.1";Qu.exports=q;var k=Qu.exports;/**
 * @license React
 * react-jsx-runtime.production.min.js
 *
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */var Sm=k,Tm=Symbol.for("react.element"),Cm=Symbol.for("react.fragment"),Rm=Object.prototype.hasOwnProperty,_m=Sm.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED.ReactCurrentOwner,Nm={key:!0,ref:!0,__self:!0,__source:!0};function op(e,t,n){var r,a={},o=null,i=null;n!==void 0&&(o=""+n),t.key!==void 0&&(o=""+t.key),t.ref!==void 0&&(i=t.ref);for(r in t)Rm.call(t,r)&&!Nm.hasOwnProperty(r)&&(a[r]=t[r]);if(e&&e.defaultProps)for(r in t=e.defaultProps,t)a[r]===void 0&&(a[r]=t[r]);return{$$typeof:Tm,type:e,key:o,ref:i,props:a,_owner:_m.current}}Vi.Fragment=Cm;Vi.jsx=op;Vi.jsxs=op;Yu.exports=Vi;var c=Yu.exports,ip={exports:{}},At={},sp={exports:{}},lp={};/**
 * @license React
 * scheduler.production.min.js
 *
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */(function(e){function t(_,H){var W=_.length;_.push(H);e:for(;0<W;){var I=W-1>>>1,K=_[I];if(0<a(K,H))_[I]=H,_[W]=K,W=I;else break e}}function n(_){return _.length===0?null:_[0]}function r(_){if(_.length===0)return null;var H=_[0],W=_.pop();if(W!==H){_[0]=W;e:for(var I=0,K=_.length,Te=K>>>1;I<Te;){var se=2*(I+1)-1,Le=_[se],Z=se+1,wt=_[Z];if(0>a(Le,W))Z<K&&0>a(wt,Le)?(_[I]=wt,_[Z]=W,I=Z):(_[I]=Le,_[se]=W,I=se);else if(Z<K&&0>a(wt,W))_[I]=wt,_[Z]=W,I=Z;else break e}}return H}function a(_,H){var W=_.sortIndex-H.sortIndex;return W!==0?W:_.id-H.id}if(typeof performance=="object"&&typeof performance.now=="function"){var o=performance;e.unstable_now=function(){return o.now()}}else{var i=Date,l=i.now();e.unstable_now=function(){return i.now()-l}}var d=[],u=[],g=1,x=null,w=3,E=!1,R=!1,C=!1,D=typeof setTimeout=="function"?setTimeout:null,h=typeof clearTimeout=="function"?clearTimeout:null,p=typeof setImmediate<"u"?setImmediate:null;typeof navigator<"u"&&navigator.scheduling!==void 0&&navigator.scheduling.isInputPending!==void 0&&navigator.scheduling.isInputPending.bind(navigator.scheduling);function f(_){for(var H=n(u);H!==null;){if(H.callback===null)r(u);else if(H.startTime<=_)r(u),H.sortIndex=H.expirationTime,t(d,H);else break;H=n(u)}}function m(_){if(C=!1,f(_),!R)if(n(d)!==null)R=!0,lt(y);else{var H=n(u);H!==null&&xt(m,H.startTime-_)}}function y(_,H){R=!1,C&&(C=!1,h(A),A=-1),E=!0;var W=w;try{for(f(H),x=n(d);x!==null&&(!(x.expirationTime>H)||_&&!B());){var I=x.callback;if(typeof I=="function"){x.callback=null,w=x.priorityLevel;var K=I(x.expirationTime<=H);H=e.unstable_now(),typeof K=="function"?x.callback=K:x===n(d)&&r(d),f(H)}else r(d);x=n(d)}if(x!==null)var Te=!0;else{var se=n(u);se!==null&&xt(m,se.startTime-H),Te=!1}return Te}finally{x=null,w=W,E=!1}}var s=!1,T=null,A=-1,$=5,P=-1;function B(){return!(e.unstable_now()-P<$)}function ge(){if(T!==null){var _=e.unstable_now();P=_;var H=!0;try{H=T(!0,_)}finally{H?ie():(s=!1,T=null)}}else s=!1}var ie;if(typeof p=="function")ie=function(){p(ge)};else if(typeof MessageChannel<"u"){var Se=new MessageChannel,st=Se.port2;Se.port1.onmessage=ge,ie=function(){st.postMessage(null)}}else ie=function(){D(ge,0)};function lt(_){T=_,s||(s=!0,ie())}function xt(_,H){A=D(function(){_(e.unstable_now())},H)}e.unstable_IdlePriority=5,e.unstable_ImmediatePriority=1,e.unstable_LowPriority=4,e.unstable_NormalPriority=3,e.unstable_Profiling=null,e.unstable_UserBlockingPriority=2,e.unstable_cancelCallback=function(_){_.callback=null},e.unstable_continueExecution=function(){R||E||(R=!0,lt(y))},e.unstable_forceFrameRate=function(_){0>_||125<_?console.error("forceFrameRate takes a positive int between 0 and 125, forcing frame rates higher than 125 fps is not supported"):$=0<_?Math.floor(1e3/_):5},e.unstable_getCurrentPriorityLevel=function(){return w},e.unstable_getFirstCallbackNode=function(){return n(d)},e.unstable_next=function(_){switch(w){case 1:case 2:case 3:var H=3;break;default:H=w}var W=w;w=H;try{return _()}finally{w=W}},e.unstable_pauseExecution=function(){},e.unstable_requestPaint=function(){},e.unstable_runWithPriority=function(_,H){switch(_){case 1:case 2:case 3:case 4:case 5:break;default:_=3}var W=w;w=_;try{return H()}finally{w=W}},e.unstable_scheduleCallback=function(_,H,W){var I=e.unstable_now();switch(typeof W=="object"&&W!==null?(W=W.delay,W=typeof W=="number"&&0<W?I+W:I):W=I,_){case 1:var K=-1;break;case 2:K=250;break;case 5:K=1073741823;break;case 4:K=1e4;break;default:K=5e3}return K=W+K,_={id:g++,callback:H,priorityLevel:_,startTime:W,expirationTime:K,sortIndex:-1},W>I?(_.sortIndex=W,t(u,_),n(d)===null&&_===n(u)&&(C?(h(A),A=-1):C=!0,xt(m,W-I))):(_.sortIndex=K,t(d,_),R||E||(R=!0,lt(y))),_},e.unstable_shouldYield=B,e.unstable_wrapCallback=function(_){var H=w;return function(){var W=w;w=H;try{return _.apply(this,arguments)}finally{w=W}}}})(lp);sp.exports=lp;var Am=sp.exports;/**
 * @license React
 * react-dom.production.min.js
 *
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */var Lm=k,Nt=Am;function N(e){for(var t="https://reactjs.org/docs/error-decoder.html?invariant="+e,n=1;n<arguments.length;n++)t+="&args[]="+encodeURIComponent(arguments[n]);return"Minified React error #"+e+"; visit "+t+" for the full message or use the non-minified dev environment for full errors and additional helpful warnings."}var dp=new Set,to={};function yr(e,t){ia(e,t),ia(e+"Capture",t)}function ia(e,t){for(to[e]=t,e=0;e<t.length;e++)dp.add(t[e])}var Tn=!(typeof window>"u"||typeof window.document>"u"||typeof window.document.createElement>"u"),il=Object.prototype.hasOwnProperty,Om=/^[:A-Z_a-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u02FF\u0370-\u037D\u037F-\u1FFF\u200C-\u200D\u2070-\u218F\u2C00-\u2FEF\u3001-\uD7FF\uF900-\uFDCF\uFDF0-\uFFFD][:A-Z_a-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u02FF\u0370-\u037D\u037F-\u1FFF\u200C-\u200D\u2070-\u218F\u2C00-\u2FEF\u3001-\uD7FF\uF900-\uFDCF\uFDF0-\uFFFD\-.0-9\u00B7\u0300-\u036F\u203F-\u2040]*$/,Pc={},Ic={};function Pm(e){return il.call(Ic,e)?!0:il.call(Pc,e)?!1:Om.test(e)?Ic[e]=!0:(Pc[e]=!0,!1)}function Im(e,t,n,r){if(n!==null&&n.type===0)return!1;switch(typeof t){case"function":case"symbol":return!0;case"boolean":return r?!1:n!==null?!n.acceptsBooleans:(e=e.toLowerCase().slice(0,5),e!=="data-"&&e!=="aria-");default:return!1}}function Mm(e,t,n,r){if(t===null||typeof t>"u"||Im(e,t,n,r))return!0;if(r)return!1;if(n!==null)switch(n.type){case 3:return!t;case 4:return t===!1;case 5:return isNaN(t);case 6:return isNaN(t)||1>t}return!1}function it(e,t,n,r,a,o,i){this.acceptsBooleans=t===2||t===3||t===4,this.attributeName=r,this.attributeNamespace=a,this.mustUseProperty=n,this.propertyName=e,this.type=t,this.sanitizeURL=o,this.removeEmptyString=i}var We={};"children dangerouslySetInnerHTML defaultValue defaultChecked innerHTML suppressContentEditableWarning suppressHydrationWarning style".split(" ").forEach(function(e){We[e]=new it(e,0,!1,e,null,!1,!1)});[["acceptCharset","accept-charset"],["className","class"],["htmlFor","for"],["httpEquiv","http-equiv"]].forEach(function(e){var t=e[0];We[t]=new it(t,1,!1,e[1],null,!1,!1)});["contentEditable","draggable","spellCheck","value"].forEach(function(e){We[e]=new it(e,2,!1,e.toLowerCase(),null,!1,!1)});["autoReverse","externalResourcesRequired","focusable","preserveAlpha"].forEach(function(e){We[e]=new it(e,2,!1,e,null,!1,!1)});"allowFullScreen async autoFocus autoPlay controls default defer disabled disablePictureInPicture disableRemotePlayback formNoValidate hidden loop noModule noValidate open playsInline readOnly required reversed scoped seamless itemScope".split(" ").forEach(function(e){We[e]=new it(e,3,!1,e.toLowerCase(),null,!1,!1)});["checked","multiple","muted","selected"].forEach(function(e){We[e]=new it(e,3,!0,e,null,!1,!1)});["capture","download"].forEach(function(e){We[e]=new it(e,4,!1,e,null,!1,!1)});["cols","rows","size","span"].forEach(function(e){We[e]=new it(e,6,!1,e,null,!1,!1)});["rowSpan","start"].forEach(function(e){We[e]=new it(e,5,!1,e.toLowerCase(),null,!1,!1)});var wd=/[\-:]([a-z])/g;function yd(e){return e[1].toUpperCase()}"accent-height alignment-baseline arabic-form baseline-shift cap-height clip-path clip-rule color-interpolation color-interpolation-filters color-profile color-rendering dominant-baseline enable-background fill-opacity fill-rule flood-color flood-opacity font-family font-size font-size-adjust font-stretch font-style font-variant font-weight glyph-name glyph-orientation-horizontal glyph-orientation-vertical horiz-adv-x horiz-origin-x image-rendering letter-spacing lighting-color marker-end marker-mid marker-start overline-position overline-thickness paint-order panose-1 pointer-events rendering-intent shape-rendering stop-color stop-opacity strikethrough-position strikethrough-thickness stroke-dasharray stroke-dashoffset stroke-linecap stroke-linejoin stroke-miterlimit stroke-opacity stroke-width text-anchor text-decoration text-rendering underline-position underline-thickness unicode-bidi unicode-range units-per-em v-alphabetic v-hanging v-ideographic v-mathematical vector-effect vert-adv-y vert-origin-x vert-origin-y word-spacing writing-mode xmlns:xlink x-height".split(" ").forEach(function(e){var t=e.replace(wd,yd);We[t]=new it(t,1,!1,e,null,!1,!1)});"xlink:actuate xlink:arcrole xlink:role xlink:show xlink:title xlink:type".split(" ").forEach(function(e){var t=e.replace(wd,yd);We[t]=new it(t,1,!1,e,"http://www.w3.org/1999/xlink",!1,!1)});["xml:base","xml:lang","xml:space"].forEach(function(e){var t=e.replace(wd,yd);We[t]=new it(t,1,!1,e,"http://www.w3.org/XML/1998/namespace",!1,!1)});["tabIndex","crossOrigin"].forEach(function(e){We[e]=new it(e,1,!1,e.toLowerCase(),null,!1,!1)});We.xlinkHref=new it("xlinkHref",1,!1,"xlink:href","http://www.w3.org/1999/xlink",!0,!1);["src","href","action","formAction"].forEach(function(e){We[e]=new it(e,1,!1,e.toLowerCase(),null,!0,!0)});function bd(e,t,n,r){var a=We.hasOwnProperty(t)?We[t]:null;(a!==null?a.type!==0:r||!(2<t.length)||t[0]!=="o"&&t[0]!=="O"||t[1]!=="n"&&t[1]!=="N")&&(Mm(t,n,a,r)&&(n=null),r||a===null?Pm(t)&&(n===null?e.removeAttribute(t):e.setAttribute(t,""+n)):a.mustUseProperty?e[a.propertyName]=n===null?a.type===3?!1:"":n:(t=a.attributeName,r=a.attributeNamespace,n===null?e.removeAttribute(t):(a=a.type,n=a===3||a===4&&n===!0?"":""+n,r?e.setAttributeNS(r,t,n):e.setAttribute(t,n))))}var An=Lm.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED,No=Symbol.for("react.element"),Hr=Symbol.for("react.portal"),jr=Symbol.for("react.fragment"),kd=Symbol.for("react.strict_mode"),sl=Symbol.for("react.profiler"),cp=Symbol.for("react.provider"),hp=Symbol.for("react.context"),Ed=Symbol.for("react.forward_ref"),ll=Symbol.for("react.suspense"),dl=Symbol.for("react.suspense_list"),Sd=Symbol.for("react.memo"),Dn=Symbol.for("react.lazy"),up=Symbol.for("react.offscreen"),Mc=Symbol.iterator;function va(e){return e===null||typeof e!="object"?null:(e=Mc&&e[Mc]||e["@@iterator"],typeof e=="function"?e:null)}var me=Object.assign,ms;function Pa(e){if(ms===void 0)try{throw Error()}catch(n){var t=n.stack.trim().match(/\n( *(at )?)/);ms=t&&t[1]||""}return`
`+ms+e}var gs=!1;function vs(e,t){if(!e||gs)return"";gs=!0;var n=Error.prepareStackTrace;Error.prepareStackTrace=void 0;try{if(t)if(t=function(){throw Error()},Object.defineProperty(t.prototype,"props",{set:function(){throw Error()}}),typeof Reflect=="object"&&Reflect.construct){try{Reflect.construct(t,[])}catch(u){var r=u}Reflect.construct(e,[],t)}else{try{t.call()}catch(u){r=u}e.call(t.prototype)}else{try{throw Error()}catch(u){r=u}e()}}catch(u){if(u&&r&&typeof u.stack=="string"){for(var a=u.stack.split(`
`),o=r.stack.split(`
`),i=a.length-1,l=o.length-1;1<=i&&0<=l&&a[i]!==o[l];)l--;for(;1<=i&&0<=l;i--,l--)if(a[i]!==o[l]){if(i!==1||l!==1)do if(i--,l--,0>l||a[i]!==o[l]){var d=`
`+a[i].replace(" at new "," at ");return e.displayName&&d.includes("<anonymous>")&&(d=d.replace("<anonymous>",e.displayName)),d}while(1<=i&&0<=l);break}}}finally{gs=!1,Error.prepareStackTrace=n}return(e=e?e.displayName||e.name:"")?Pa(e):""}function Dm(e){switch(e.tag){case 5:return Pa(e.type);case 16:return Pa("Lazy");case 13:return Pa("Suspense");case 19:return Pa("SuspenseList");case 0:case 2:case 15:return e=vs(e.type,!1),e;case 11:return e=vs(e.type.render,!1),e;case 1:return e=vs(e.type,!0),e;default:return""}}function cl(e){if(e==null)return null;if(typeof e=="function")return e.displayName||e.name||null;if(typeof e=="string")return e;switch(e){case jr:return"Fragment";case Hr:return"Portal";case sl:return"Profiler";case kd:return"StrictMode";case ll:return"Suspense";case dl:return"SuspenseList"}if(typeof e=="object")switch(e.$$typeof){case hp:return(e.displayName||"Context")+".Consumer";case cp:return(e._context.displayName||"Context")+".Provider";case Ed:var t=e.render;return e=e.displayName,e||(e=t.displayName||t.name||"",e=e!==""?"ForwardRef("+e+")":"ForwardRef"),e;case Sd:return t=e.displayName||null,t!==null?t:cl(e.type)||"Memo";case Dn:t=e._payload,e=e._init;try{return cl(e(t))}catch{}}return null}function $m(e){var t=e.type;switch(e.tag){case 24:return"Cache";case 9:return(t.displayName||"Context")+".Consumer";case 10:return(t._context.displayName||"Context")+".Provider";case 18:return"DehydratedFragment";case 11:return e=t.render,e=e.displayName||e.name||"",t.displayName||(e!==""?"ForwardRef("+e+")":"ForwardRef");case 7:return"Fragment";case 5:return t;case 4:return"Portal";case 3:return"Root";case 6:return"Text";case 16:return cl(t);case 8:return t===kd?"StrictMode":"Mode";case 22:return"Offscreen";case 12:return"Profiler";case 21:return"Scope";case 13:return"Suspense";case 19:return"SuspenseList";case 25:return"TracingMarker";case 1:case 0:case 17:case 2:case 14:case 15:if(typeof t=="function")return t.displayName||t.name||null;if(typeof t=="string")return t}return null}function qn(e){switch(typeof e){case"boolean":case"number":case"string":case"undefined":return e;case"object":return e;default:return""}}function pp(e){var t=e.type;return(e=e.nodeName)&&e.toLowerCase()==="input"&&(t==="checkbox"||t==="radio")}function zm(e){var t=pp(e)?"checked":"value",n=Object.getOwnPropertyDescriptor(e.constructor.prototype,t),r=""+e[t];if(!e.hasOwnProperty(t)&&typeof n<"u"&&typeof n.get=="function"&&typeof n.set=="function"){var a=n.get,o=n.set;return Object.defineProperty(e,t,{configurable:!0,get:function(){return a.call(this)},set:function(i){r=""+i,o.call(this,i)}}),Object.defineProperty(e,t,{enumerable:n.enumerable}),{getValue:function(){return r},setValue:function(i){r=""+i},stopTracking:function(){e._valueTracker=null,delete e[t]}}}}function Ao(e){e._valueTracker||(e._valueTracker=zm(e))}function fp(e){if(!e)return!1;var t=e._valueTracker;if(!t)return!0;var n=t.getValue(),r="";return e&&(r=pp(e)?e.checked?"true":"false":e.value),e=r,e!==n?(t.setValue(e),!0):!1}function vi(e){if(e=e||(typeof document<"u"?document:void 0),typeof e>"u")return null;try{return e.activeElement||e.body}catch{return e.body}}function hl(e,t){var n=t.checked;return me({},t,{defaultChecked:void 0,defaultValue:void 0,value:void 0,checked:n??e._wrapperState.initialChecked})}function Dc(e,t){var n=t.defaultValue==null?"":t.defaultValue,r=t.checked!=null?t.checked:t.defaultChecked;n=qn(t.value!=null?t.value:n),e._wrapperState={initialChecked:r,initialValue:n,controlled:t.type==="checkbox"||t.type==="radio"?t.checked!=null:t.value!=null}}function mp(e,t){t=t.checked,t!=null&&bd(e,"checked",t,!1)}function ul(e,t){mp(e,t);var n=qn(t.value),r=t.type;if(n!=null)r==="number"?(n===0&&e.value===""||e.value!=n)&&(e.value=""+n):e.value!==""+n&&(e.value=""+n);else if(r==="submit"||r==="reset"){e.removeAttribute("value");return}t.hasOwnProperty("value")?pl(e,t.type,n):t.hasOwnProperty("defaultValue")&&pl(e,t.type,qn(t.defaultValue)),t.checked==null&&t.defaultChecked!=null&&(e.defaultChecked=!!t.defaultChecked)}function $c(e,t,n){if(t.hasOwnProperty("value")||t.hasOwnProperty("defaultValue")){var r=t.type;if(!(r!=="submit"&&r!=="reset"||t.value!==void 0&&t.value!==null))return;t=""+e._wrapperState.initialValue,n||t===e.value||(e.value=t),e.defaultValue=t}n=e.name,n!==""&&(e.name=""),e.defaultChecked=!!e._wrapperState.initialChecked,n!==""&&(e.name=n)}function pl(e,t,n){(t!=="number"||vi(e.ownerDocument)!==e)&&(n==null?e.defaultValue=""+e._wrapperState.initialValue:e.defaultValue!==""+n&&(e.defaultValue=""+n))}var Ia=Array.isArray;function Jr(e,t,n,r){if(e=e.options,t){t={};for(var a=0;a<n.length;a++)t["$"+n[a]]=!0;for(n=0;n<e.length;n++)a=t.hasOwnProperty("$"+e[n].value),e[n].selected!==a&&(e[n].selected=a),a&&r&&(e[n].defaultSelected=!0)}else{for(n=""+qn(n),t=null,a=0;a<e.length;a++){if(e[a].value===n){e[a].selected=!0,r&&(e[a].defaultSelected=!0);return}t!==null||e[a].disabled||(t=e[a])}t!==null&&(t.selected=!0)}}function fl(e,t){if(t.dangerouslySetInnerHTML!=null)throw Error(N(91));return me({},t,{value:void 0,defaultValue:void 0,children:""+e._wrapperState.initialValue})}function zc(e,t){var n=t.value;if(n==null){if(n=t.children,t=t.defaultValue,n!=null){if(t!=null)throw Error(N(92));if(Ia(n)){if(1<n.length)throw Error(N(93));n=n[0]}t=n}t==null&&(t=""),n=t}e._wrapperState={initialValue:qn(n)}}function gp(e,t){var n=qn(t.value),r=qn(t.defaultValue);n!=null&&(n=""+n,n!==e.value&&(e.value=n),t.defaultValue==null&&e.defaultValue!==n&&(e.defaultValue=n)),r!=null&&(e.defaultValue=""+r)}function Fc(e){var t=e.textContent;t===e._wrapperState.initialValue&&t!==""&&t!==null&&(e.value=t)}function vp(e){switch(e){case"svg":return"http://www.w3.org/2000/svg";case"math":return"http://www.w3.org/1998/Math/MathML";default:return"http://www.w3.org/1999/xhtml"}}function ml(e,t){return e==null||e==="http://www.w3.org/1999/xhtml"?vp(t):e==="http://www.w3.org/2000/svg"&&t==="foreignObject"?"http://www.w3.org/1999/xhtml":e}var Lo,xp=function(e){return typeof MSApp<"u"&&MSApp.execUnsafeLocalFunction?function(t,n,r,a){MSApp.execUnsafeLocalFunction(function(){return e(t,n,r,a)})}:e}(function(e,t){if(e.namespaceURI!=="http://www.w3.org/2000/svg"||"innerHTML"in e)e.innerHTML=t;else{for(Lo=Lo||document.createElement("div"),Lo.innerHTML="<svg>"+t.valueOf().toString()+"</svg>",t=Lo.firstChild;e.firstChild;)e.removeChild(e.firstChild);for(;t.firstChild;)e.appendChild(t.firstChild)}});function no(e,t){if(t){var n=e.firstChild;if(n&&n===e.lastChild&&n.nodeType===3){n.nodeValue=t;return}}e.textContent=t}var Ba={animationIterationCount:!0,aspectRatio:!0,borderImageOutset:!0,borderImageSlice:!0,borderImageWidth:!0,boxFlex:!0,boxFlexGroup:!0,boxOrdinalGroup:!0,columnCount:!0,columns:!0,flex:!0,flexGrow:!0,flexPositive:!0,flexShrink:!0,flexNegative:!0,flexOrder:!0,gridArea:!0,gridRow:!0,gridRowEnd:!0,gridRowSpan:!0,gridRowStart:!0,gridColumn:!0,gridColumnEnd:!0,gridColumnSpan:!0,gridColumnStart:!0,fontWeight:!0,lineClamp:!0,lineHeight:!0,opacity:!0,order:!0,orphans:!0,tabSize:!0,widows:!0,zIndex:!0,zoom:!0,fillOpacity:!0,floodOpacity:!0,stopOpacity:!0,strokeDasharray:!0,strokeDashoffset:!0,strokeMiterlimit:!0,strokeOpacity:!0,strokeWidth:!0},Fm=["Webkit","ms","Moz","O"];Object.keys(Ba).forEach(function(e){Fm.forEach(function(t){t=t+e.charAt(0).toUpperCase()+e.substring(1),Ba[t]=Ba[e]})});function wp(e,t,n){return t==null||typeof t=="boolean"||t===""?"":n||typeof t!="number"||t===0||Ba.hasOwnProperty(e)&&Ba[e]?(""+t).trim():t+"px"}function yp(e,t){e=e.style;for(var n in t)if(t.hasOwnProperty(n)){var r=n.indexOf("--")===0,a=wp(n,t[n],r);n==="float"&&(n="cssFloat"),r?e.setProperty(n,a):e[n]=a}}var Hm=me({menuitem:!0},{area:!0,base:!0,br:!0,col:!0,embed:!0,hr:!0,img:!0,input:!0,keygen:!0,link:!0,meta:!0,param:!0,source:!0,track:!0,wbr:!0});function gl(e,t){if(t){if(Hm[e]&&(t.children!=null||t.dangerouslySetInnerHTML!=null))throw Error(N(137,e));if(t.dangerouslySetInnerHTML!=null){if(t.children!=null)throw Error(N(60));if(typeof t.dangerouslySetInnerHTML!="object"||!("__html"in t.dangerouslySetInnerHTML))throw Error(N(61))}if(t.style!=null&&typeof t.style!="object")throw Error(N(62))}}function vl(e,t){if(e.indexOf("-")===-1)return typeof t.is=="string";switch(e){case"annotation-xml":case"color-profile":case"font-face":case"font-face-src":case"font-face-uri":case"font-face-format":case"font-face-name":case"missing-glyph":return!1;default:return!0}}var xl=null;function Td(e){return e=e.target||e.srcElement||window,e.correspondingUseElement&&(e=e.correspondingUseElement),e.nodeType===3?e.parentNode:e}var wl=null,ea=null,ta=null;function Hc(e){if(e=So(e)){if(typeof wl!="function")throw Error(N(280));var t=e.stateNode;t&&(t=Qi(t),wl(e.stateNode,e.type,t))}}function bp(e){ea?ta?ta.push(e):ta=[e]:ea=e}function kp(){if(ea){var e=ea,t=ta;if(ta=ea=null,Hc(e),t)for(e=0;e<t.length;e++)Hc(t[e])}}function Ep(e,t){return e(t)}function Sp(){}var xs=!1;function Tp(e,t,n){if(xs)return e(t,n);xs=!0;try{return Ep(e,t,n)}finally{xs=!1,(ea!==null||ta!==null)&&(Sp(),kp())}}function ro(e,t){var n=e.stateNode;if(n===null)return null;var r=Qi(n);if(r===null)return null;n=r[t];e:switch(t){case"onClick":case"onClickCapture":case"onDoubleClick":case"onDoubleClickCapture":case"onMouseDown":case"onMouseDownCapture":case"onMouseMove":case"onMouseMoveCapture":case"onMouseUp":case"onMouseUpCapture":case"onMouseEnter":(r=!r.disabled)||(e=e.type,r=!(e==="button"||e==="input"||e==="select"||e==="textarea")),e=!r;break e;default:e=!1}if(e)return null;if(n&&typeof n!="function")throw Error(N(231,t,typeof n));return n}var yl=!1;if(Tn)try{var xa={};Object.defineProperty(xa,"passive",{get:function(){yl=!0}}),window.addEventListener("test",xa,xa),window.removeEventListener("test",xa,xa)}catch{yl=!1}function jm(e,t,n,r,a,o,i,l,d){var u=Array.prototype.slice.call(arguments,3);try{t.apply(n,u)}catch(g){this.onError(g)}}var Wa=!1,xi=null,wi=!1,bl=null,Bm={onError:function(e){Wa=!0,xi=e}};function Wm(e,t,n,r,a,o,i,l,d){Wa=!1,xi=null,jm.apply(Bm,arguments)}function Um(e,t,n,r,a,o,i,l,d){if(Wm.apply(this,arguments),Wa){if(Wa){var u=xi;Wa=!1,xi=null}else throw Error(N(198));wi||(wi=!0,bl=u)}}function br(e){var t=e,n=e;if(e.alternate)for(;t.return;)t=t.return;else{e=t;do t=e,t.flags&4098&&(n=t.return),e=t.return;while(e)}return t.tag===3?n:null}function Cp(e){if(e.tag===13){var t=e.memoizedState;if(t===null&&(e=e.alternate,e!==null&&(t=e.memoizedState)),t!==null)return t.dehydrated}return null}function jc(e){if(br(e)!==e)throw Error(N(188))}function Vm(e){var t=e.alternate;if(!t){if(t=br(e),t===null)throw Error(N(188));return t!==e?null:e}for(var n=e,r=t;;){var a=n.return;if(a===null)break;var o=a.alternate;if(o===null){if(r=a.return,r!==null){n=r;continue}break}if(a.child===o.child){for(o=a.child;o;){if(o===n)return jc(a),e;if(o===r)return jc(a),t;o=o.sibling}throw Error(N(188))}if(n.return!==r.return)n=a,r=o;else{for(var i=!1,l=a.child;l;){if(l===n){i=!0,n=a,r=o;break}if(l===r){i=!0,r=a,n=o;break}l=l.sibling}if(!i){for(l=o.child;l;){if(l===n){i=!0,n=o,r=a;break}if(l===r){i=!0,r=o,n=a;break}l=l.sibling}if(!i)throw Error(N(189))}}if(n.alternate!==r)throw Error(N(190))}if(n.tag!==3)throw Error(N(188));return n.stateNode.current===n?e:t}function Rp(e){return e=Vm(e),e!==null?_p(e):null}function _p(e){if(e.tag===5||e.tag===6)return e;for(e=e.child;e!==null;){var t=_p(e);if(t!==null)return t;e=e.sibling}return null}var Np=Nt.unstable_scheduleCallback,Bc=Nt.unstable_cancelCallback,Gm=Nt.unstable_shouldYield,Km=Nt.unstable_requestPaint,Ee=Nt.unstable_now,Xm=Nt.unstable_getCurrentPriorityLevel,Cd=Nt.unstable_ImmediatePriority,Ap=Nt.unstable_UserBlockingPriority,yi=Nt.unstable_NormalPriority,Ym=Nt.unstable_LowPriority,Lp=Nt.unstable_IdlePriority,Gi=null,hn=null;function Qm(e){if(hn&&typeof hn.onCommitFiberRoot=="function")try{hn.onCommitFiberRoot(Gi,e,void 0,(e.current.flags&128)===128)}catch{}}var Jt=Math.clz32?Math.clz32:Jm,qm=Math.log,Zm=Math.LN2;function Jm(e){return e>>>=0,e===0?32:31-(qm(e)/Zm|0)|0}var Oo=64,Po=4194304;function Ma(e){switch(e&-e){case 1:return 1;case 2:return 2;case 4:return 4;case 8:return 8;case 16:return 16;case 32:return 32;case 64:case 128:case 256:case 512:case 1024:case 2048:case 4096:case 8192:case 16384:case 32768:case 65536:case 131072:case 262144:case 524288:case 1048576:case 2097152:return e&4194240;case 4194304:case 8388608:case 16777216:case 33554432:case 67108864:return e&130023424;case 134217728:return 134217728;case 268435456:return 268435456;case 536870912:return 536870912;case 1073741824:return 1073741824;default:return e}}function bi(e,t){var n=e.pendingLanes;if(n===0)return 0;var r=0,a=e.suspendedLanes,o=e.pingedLanes,i=n&268435455;if(i!==0){var l=i&~a;l!==0?r=Ma(l):(o&=i,o!==0&&(r=Ma(o)))}else i=n&~a,i!==0?r=Ma(i):o!==0&&(r=Ma(o));if(r===0)return 0;if(t!==0&&t!==r&&!(t&a)&&(a=r&-r,o=t&-t,a>=o||a===16&&(o&4194240)!==0))return t;if(r&4&&(r|=n&16),t=e.entangledLanes,t!==0)for(e=e.entanglements,t&=r;0<t;)n=31-Jt(t),a=1<<n,r|=e[n],t&=~a;return r}function eg(e,t){switch(e){case 1:case 2:case 4:return t+250;case 8:case 16:case 32:case 64:case 128:case 256:case 512:case 1024:case 2048:case 4096:case 8192:case 16384:case 32768:case 65536:case 131072:case 262144:case 524288:case 1048576:case 2097152:return t+5e3;case 4194304:case 8388608:case 16777216:case 33554432:case 67108864:return-1;case 134217728:case 268435456:case 536870912:case 1073741824:return-1;default:return-1}}function tg(e,t){for(var n=e.suspendedLanes,r=e.pingedLanes,a=e.expirationTimes,o=e.pendingLanes;0<o;){var i=31-Jt(o),l=1<<i,d=a[i];d===-1?(!(l&n)||l&r)&&(a[i]=eg(l,t)):d<=t&&(e.expiredLanes|=l),o&=~l}}function kl(e){return e=e.pendingLanes&-1073741825,e!==0?e:e&1073741824?1073741824:0}function Op(){var e=Oo;return Oo<<=1,!(Oo&4194240)&&(Oo=64),e}function ws(e){for(var t=[],n=0;31>n;n++)t.push(e);return t}function ko(e,t,n){e.pendingLanes|=t,t!==536870912&&(e.suspendedLanes=0,e.pingedLanes=0),e=e.eventTimes,t=31-Jt(t),e[t]=n}function ng(e,t){var n=e.pendingLanes&~t;e.pendingLanes=t,e.suspendedLanes=0,e.pingedLanes=0,e.expiredLanes&=t,e.mutableReadLanes&=t,e.entangledLanes&=t,t=e.entanglements;var r=e.eventTimes;for(e=e.expirationTimes;0<n;){var a=31-Jt(n),o=1<<a;t[a]=0,r[a]=-1,e[a]=-1,n&=~o}}function Rd(e,t){var n=e.entangledLanes|=t;for(e=e.entanglements;n;){var r=31-Jt(n),a=1<<r;a&t|e[r]&t&&(e[r]|=t),n&=~a}}var ae=0;function Pp(e){return e&=-e,1<e?4<e?e&268435455?16:536870912:4:1}var Ip,_d,Mp,Dp,$p,El=!1,Io=[],Wn=null,Un=null,Vn=null,ao=new Map,oo=new Map,Fn=[],rg="mousedown mouseup touchcancel touchend touchstart auxclick dblclick pointercancel pointerdown pointerup dragend dragstart drop compositionend compositionstart keydown keypress keyup input textInput copy cut paste click change contextmenu reset submit".split(" ");function Wc(e,t){switch(e){case"focusin":case"focusout":Wn=null;break;case"dragenter":case"dragleave":Un=null;break;case"mouseover":case"mouseout":Vn=null;break;case"pointerover":case"pointerout":ao.delete(t.pointerId);break;case"gotpointercapture":case"lostpointercapture":oo.delete(t.pointerId)}}function wa(e,t,n,r,a,o){return e===null||e.nativeEvent!==o?(e={blockedOn:t,domEventName:n,eventSystemFlags:r,nativeEvent:o,targetContainers:[a]},t!==null&&(t=So(t),t!==null&&_d(t)),e):(e.eventSystemFlags|=r,t=e.targetContainers,a!==null&&t.indexOf(a)===-1&&t.push(a),e)}function ag(e,t,n,r,a){switch(t){case"focusin":return Wn=wa(Wn,e,t,n,r,a),!0;case"dragenter":return Un=wa(Un,e,t,n,r,a),!0;case"mouseover":return Vn=wa(Vn,e,t,n,r,a),!0;case"pointerover":var o=a.pointerId;return ao.set(o,wa(ao.get(o)||null,e,t,n,r,a)),!0;case"gotpointercapture":return o=a.pointerId,oo.set(o,wa(oo.get(o)||null,e,t,n,r,a)),!0}return!1}function zp(e){var t=dr(e.target);if(t!==null){var n=br(t);if(n!==null){if(t=n.tag,t===13){if(t=Cp(n),t!==null){e.blockedOn=t,$p(e.priority,function(){Mp(n)});return}}else if(t===3&&n.stateNode.current.memoizedState.isDehydrated){e.blockedOn=n.tag===3?n.stateNode.containerInfo:null;return}}}e.blockedOn=null}function ni(e){if(e.blockedOn!==null)return!1;for(var t=e.targetContainers;0<t.length;){var n=Sl(e.domEventName,e.eventSystemFlags,t[0],e.nativeEvent);if(n===null){n=e.nativeEvent;var r=new n.constructor(n.type,n);xl=r,n.target.dispatchEvent(r),xl=null}else return t=So(n),t!==null&&_d(t),e.blockedOn=n,!1;t.shift()}return!0}function Uc(e,t,n){ni(e)&&n.delete(t)}function og(){El=!1,Wn!==null&&ni(Wn)&&(Wn=null),Un!==null&&ni(Un)&&(Un=null),Vn!==null&&ni(Vn)&&(Vn=null),ao.forEach(Uc),oo.forEach(Uc)}function ya(e,t){e.blockedOn===t&&(e.blockedOn=null,El||(El=!0,Nt.unstable_scheduleCallback(Nt.unstable_NormalPriority,og)))}function io(e){function t(a){return ya(a,e)}if(0<Io.length){ya(Io[0],e);for(var n=1;n<Io.length;n++){var r=Io[n];r.blockedOn===e&&(r.blockedOn=null)}}for(Wn!==null&&ya(Wn,e),Un!==null&&ya(Un,e),Vn!==null&&ya(Vn,e),ao.forEach(t),oo.forEach(t),n=0;n<Fn.length;n++)r=Fn[n],r.blockedOn===e&&(r.blockedOn=null);for(;0<Fn.length&&(n=Fn[0],n.blockedOn===null);)zp(n),n.blockedOn===null&&Fn.shift()}var na=An.ReactCurrentBatchConfig,ki=!0;function ig(e,t,n,r){var a=ae,o=na.transition;na.transition=null;try{ae=1,Nd(e,t,n,r)}finally{ae=a,na.transition=o}}function sg(e,t,n,r){var a=ae,o=na.transition;na.transition=null;try{ae=4,Nd(e,t,n,r)}finally{ae=a,na.transition=o}}function Nd(e,t,n,r){if(ki){var a=Sl(e,t,n,r);if(a===null)Ns(e,t,r,Ei,n),Wc(e,r);else if(ag(a,e,t,n,r))r.stopPropagation();else if(Wc(e,r),t&4&&-1<rg.indexOf(e)){for(;a!==null;){var o=So(a);if(o!==null&&Ip(o),o=Sl(e,t,n,r),o===null&&Ns(e,t,r,Ei,n),o===a)break;a=o}a!==null&&r.stopPropagation()}else Ns(e,t,r,null,n)}}var Ei=null;function Sl(e,t,n,r){if(Ei=null,e=Td(r),e=dr(e),e!==null)if(t=br(e),t===null)e=null;else if(n=t.tag,n===13){if(e=Cp(t),e!==null)return e;e=null}else if(n===3){if(t.stateNode.current.memoizedState.isDehydrated)return t.tag===3?t.stateNode.containerInfo:null;e=null}else t!==e&&(e=null);return Ei=e,null}function Fp(e){switch(e){case"cancel":case"click":case"close":case"contextmenu":case"copy":case"cut":case"auxclick":case"dblclick":case"dragend":case"dragstart":case"drop":case"focusin":case"focusout":case"input":case"invalid":case"keydown":case"keypress":case"keyup":case"mousedown":case"mouseup":case"paste":case"pause":case"play":case"pointercancel":case"pointerdown":case"pointerup":case"ratechange":case"reset":case"resize":case"seeked":case"submit":case"touchcancel":case"touchend":case"touchstart":case"volumechange":case"change":case"selectionchange":case"textInput":case"compositionstart":case"compositionend":case"compositionupdate":case"beforeblur":case"afterblur":case"beforeinput":case"blur":case"fullscreenchange":case"focus":case"hashchange":case"popstate":case"select":case"selectstart":return 1;case"drag":case"dragenter":case"dragexit":case"dragleave":case"dragover":case"mousemove":case"mouseout":case"mouseover":case"pointermove":case"pointerout":case"pointerover":case"scroll":case"toggle":case"touchmove":case"wheel":case"mouseenter":case"mouseleave":case"pointerenter":case"pointerleave":return 4;case"message":switch(Xm()){case Cd:return 1;case Ap:return 4;case yi:case Ym:return 16;case Lp:return 536870912;default:return 16}default:return 16}}var jn=null,Ad=null,ri=null;function Hp(){if(ri)return ri;var e,t=Ad,n=t.length,r,a="value"in jn?jn.value:jn.textContent,o=a.length;for(e=0;e<n&&t[e]===a[e];e++);var i=n-e;for(r=1;r<=i&&t[n-r]===a[o-r];r++);return ri=a.slice(e,1<r?1-r:void 0)}function ai(e){var t=e.keyCode;return"charCode"in e?(e=e.charCode,e===0&&t===13&&(e=13)):e=t,e===10&&(e=13),32<=e||e===13?e:0}function Mo(){return!0}function Vc(){return!1}function Lt(e){function t(n,r,a,o,i){this._reactName=n,this._targetInst=a,this.type=r,this.nativeEvent=o,this.target=i,this.currentTarget=null;for(var l in e)e.hasOwnProperty(l)&&(n=e[l],this[l]=n?n(o):o[l]);return this.isDefaultPrevented=(o.defaultPrevented!=null?o.defaultPrevented:o.returnValue===!1)?Mo:Vc,this.isPropagationStopped=Vc,this}return me(t.prototype,{preventDefault:function(){this.defaultPrevented=!0;var n=this.nativeEvent;n&&(n.preventDefault?n.preventDefault():typeof n.returnValue!="unknown"&&(n.returnValue=!1),this.isDefaultPrevented=Mo)},stopPropagation:function(){var n=this.nativeEvent;n&&(n.stopPropagation?n.stopPropagation():typeof n.cancelBubble!="unknown"&&(n.cancelBubble=!0),this.isPropagationStopped=Mo)},persist:function(){},isPersistent:Mo}),t}var ma={eventPhase:0,bubbles:0,cancelable:0,timeStamp:function(e){return e.timeStamp||Date.now()},defaultPrevented:0,isTrusted:0},Ld=Lt(ma),Eo=me({},ma,{view:0,detail:0}),lg=Lt(Eo),ys,bs,ba,Ki=me({},Eo,{screenX:0,screenY:0,clientX:0,clientY:0,pageX:0,pageY:0,ctrlKey:0,shiftKey:0,altKey:0,metaKey:0,getModifierState:Od,button:0,buttons:0,relatedTarget:function(e){return e.relatedTarget===void 0?e.fromElement===e.srcElement?e.toElement:e.fromElement:e.relatedTarget},movementX:function(e){return"movementX"in e?e.movementX:(e!==ba&&(ba&&e.type==="mousemove"?(ys=e.screenX-ba.screenX,bs=e.screenY-ba.screenY):bs=ys=0,ba=e),ys)},movementY:function(e){return"movementY"in e?e.movementY:bs}}),Gc=Lt(Ki),dg=me({},Ki,{dataTransfer:0}),cg=Lt(dg),hg=me({},Eo,{relatedTarget:0}),ks=Lt(hg),ug=me({},ma,{animationName:0,elapsedTime:0,pseudoElement:0}),pg=Lt(ug),fg=me({},ma,{clipboardData:function(e){return"clipboardData"in e?e.clipboardData:window.clipboardData}}),mg=Lt(fg),gg=me({},ma,{data:0}),Kc=Lt(gg),vg={Esc:"Escape",Spacebar:" ",Left:"ArrowLeft",Up:"ArrowUp",Right:"ArrowRight",Down:"ArrowDown",Del:"Delete",Win:"OS",Menu:"ContextMenu",Apps:"ContextMenu",Scroll:"ScrollLock",MozPrintableKey:"Unidentified"},xg={8:"Backspace",9:"Tab",12:"Clear",13:"Enter",16:"Shift",17:"Control",18:"Alt",19:"Pause",20:"CapsLock",27:"Escape",32:" ",33:"PageUp",34:"PageDown",35:"End",36:"Home",37:"ArrowLeft",38:"ArrowUp",39:"ArrowRight",40:"ArrowDown",45:"Insert",46:"Delete",112:"F1",113:"F2",114:"F3",115:"F4",116:"F5",117:"F6",118:"F7",119:"F8",120:"F9",121:"F10",122:"F11",123:"F12",144:"NumLock",145:"ScrollLock",224:"Meta"},wg={Alt:"altKey",Control:"ctrlKey",Meta:"metaKey",Shift:"shiftKey"};function yg(e){var t=this.nativeEvent;return t.getModifierState?t.getModifierState(e):(e=wg[e])?!!t[e]:!1}function Od(){return yg}var bg=me({},Eo,{key:function(e){if(e.key){var t=vg[e.key]||e.key;if(t!=="Unidentified")return t}return e.type==="keypress"?(e=ai(e),e===13?"Enter":String.fromCharCode(e)):e.type==="keydown"||e.type==="keyup"?xg[e.keyCode]||"Unidentified":""},code:0,location:0,ctrlKey:0,shiftKey:0,altKey:0,metaKey:0,repeat:0,locale:0,getModifierState:Od,charCode:function(e){return e.type==="keypress"?ai(e):0},keyCode:function(e){return e.type==="keydown"||e.type==="keyup"?e.keyCode:0},which:function(e){return e.type==="keypress"?ai(e):e.type==="keydown"||e.type==="keyup"?e.keyCode:0}}),kg=Lt(bg),Eg=me({},Ki,{pointerId:0,width:0,height:0,pressure:0,tangentialPressure:0,tiltX:0,tiltY:0,twist:0,pointerType:0,isPrimary:0}),Xc=Lt(Eg),Sg=me({},Eo,{touches:0,targetTouches:0,changedTouches:0,altKey:0,metaKey:0,ctrlKey:0,shiftKey:0,getModifierState:Od}),Tg=Lt(Sg),Cg=me({},ma,{propertyName:0,elapsedTime:0,pseudoElement:0}),Rg=Lt(Cg),_g=me({},Ki,{deltaX:function(e){return"deltaX"in e?e.deltaX:"wheelDeltaX"in e?-e.wheelDeltaX:0},deltaY:function(e){return"deltaY"in e?e.deltaY:"wheelDeltaY"in e?-e.wheelDeltaY:"wheelDelta"in e?-e.wheelDelta:0},deltaZ:0,deltaMode:0}),Ng=Lt(_g),Ag=[9,13,27,32],Pd=Tn&&"CompositionEvent"in window,Ua=null;Tn&&"documentMode"in document&&(Ua=document.documentMode);var Lg=Tn&&"TextEvent"in window&&!Ua,jp=Tn&&(!Pd||Ua&&8<Ua&&11>=Ua),Yc=" ",Qc=!1;function Bp(e,t){switch(e){case"keyup":return Ag.indexOf(t.keyCode)!==-1;case"keydown":return t.keyCode!==229;case"keypress":case"mousedown":case"focusout":return!0;default:return!1}}function Wp(e){return e=e.detail,typeof e=="object"&&"data"in e?e.data:null}var Br=!1;function Og(e,t){switch(e){case"compositionend":return Wp(t);case"keypress":return t.which!==32?null:(Qc=!0,Yc);case"textInput":return e=t.data,e===Yc&&Qc?null:e;default:return null}}function Pg(e,t){if(Br)return e==="compositionend"||!Pd&&Bp(e,t)?(e=Hp(),ri=Ad=jn=null,Br=!1,e):null;switch(e){case"paste":return null;case"keypress":if(!(t.ctrlKey||t.altKey||t.metaKey)||t.ctrlKey&&t.altKey){if(t.char&&1<t.char.length)return t.char;if(t.which)return String.fromCharCode(t.which)}return null;case"compositionend":return jp&&t.locale!=="ko"?null:t.data;default:return null}}var Ig={color:!0,date:!0,datetime:!0,"datetime-local":!0,email:!0,month:!0,number:!0,password:!0,range:!0,search:!0,tel:!0,text:!0,time:!0,url:!0,week:!0};function qc(e){var t=e&&e.nodeName&&e.nodeName.toLowerCase();return t==="input"?!!Ig[e.type]:t==="textarea"}function Up(e,t,n,r){bp(r),t=Si(t,"onChange"),0<t.length&&(n=new Ld("onChange","change",null,n,r),e.push({event:n,listeners:t}))}var Va=null,so=null;function Mg(e){tf(e,0)}function Xi(e){var t=Vr(e);if(fp(t))return e}function Dg(e,t){if(e==="change")return t}var Vp=!1;if(Tn){var Es;if(Tn){var Ss="oninput"in document;if(!Ss){var Zc=document.createElement("div");Zc.setAttribute("oninput","return;"),Ss=typeof Zc.oninput=="function"}Es=Ss}else Es=!1;Vp=Es&&(!document.documentMode||9<document.documentMode)}function Jc(){Va&&(Va.detachEvent("onpropertychange",Gp),so=Va=null)}function Gp(e){if(e.propertyName==="value"&&Xi(so)){var t=[];Up(t,so,e,Td(e)),Tp(Mg,t)}}function $g(e,t,n){e==="focusin"?(Jc(),Va=t,so=n,Va.attachEvent("onpropertychange",Gp)):e==="focusout"&&Jc()}function zg(e){if(e==="selectionchange"||e==="keyup"||e==="keydown")return Xi(so)}function Fg(e,t){if(e==="click")return Xi(t)}function Hg(e,t){if(e==="input"||e==="change")return Xi(t)}function jg(e,t){return e===t&&(e!==0||1/e===1/t)||e!==e&&t!==t}var tn=typeof Object.is=="function"?Object.is:jg;function lo(e,t){if(tn(e,t))return!0;if(typeof e!="object"||e===null||typeof t!="object"||t===null)return!1;var n=Object.keys(e),r=Object.keys(t);if(n.length!==r.length)return!1;for(r=0;r<n.length;r++){var a=n[r];if(!il.call(t,a)||!tn(e[a],t[a]))return!1}return!0}function eh(e){for(;e&&e.firstChild;)e=e.firstChild;return e}function th(e,t){var n=eh(e);e=0;for(var r;n;){if(n.nodeType===3){if(r=e+n.textContent.length,e<=t&&r>=t)return{node:n,offset:t-e};e=r}e:{for(;n;){if(n.nextSibling){n=n.nextSibling;break e}n=n.parentNode}n=void 0}n=eh(n)}}function Kp(e,t){return e&&t?e===t?!0:e&&e.nodeType===3?!1:t&&t.nodeType===3?Kp(e,t.parentNode):"contains"in e?e.contains(t):e.compareDocumentPosition?!!(e.compareDocumentPosition(t)&16):!1:!1}function Xp(){for(var e=window,t=vi();t instanceof e.HTMLIFrameElement;){try{var n=typeof t.contentWindow.location.href=="string"}catch{n=!1}if(n)e=t.contentWindow;else break;t=vi(e.document)}return t}function Id(e){var t=e&&e.nodeName&&e.nodeName.toLowerCase();return t&&(t==="input"&&(e.type==="text"||e.type==="search"||e.type==="tel"||e.type==="url"||e.type==="password")||t==="textarea"||e.contentEditable==="true")}function Bg(e){var t=Xp(),n=e.focusedElem,r=e.selectionRange;if(t!==n&&n&&n.ownerDocument&&Kp(n.ownerDocument.documentElement,n)){if(r!==null&&Id(n)){if(t=r.start,e=r.end,e===void 0&&(e=t),"selectionStart"in n)n.selectionStart=t,n.selectionEnd=Math.min(e,n.value.length);else if(e=(t=n.ownerDocument||document)&&t.defaultView||window,e.getSelection){e=e.getSelection();var a=n.textContent.length,o=Math.min(r.start,a);r=r.end===void 0?o:Math.min(r.end,a),!e.extend&&o>r&&(a=r,r=o,o=a),a=th(n,o);var i=th(n,r);a&&i&&(e.rangeCount!==1||e.anchorNode!==a.node||e.anchorOffset!==a.offset||e.focusNode!==i.node||e.focusOffset!==i.offset)&&(t=t.createRange(),t.setStart(a.node,a.offset),e.removeAllRanges(),o>r?(e.addRange(t),e.extend(i.node,i.offset)):(t.setEnd(i.node,i.offset),e.addRange(t)))}}for(t=[],e=n;e=e.parentNode;)e.nodeType===1&&t.push({element:e,left:e.scrollLeft,top:e.scrollTop});for(typeof n.focus=="function"&&n.focus(),n=0;n<t.length;n++)e=t[n],e.element.scrollLeft=e.left,e.element.scrollTop=e.top}}var Wg=Tn&&"documentMode"in document&&11>=document.documentMode,Wr=null,Tl=null,Ga=null,Cl=!1;function nh(e,t,n){var r=n.window===n?n.document:n.nodeType===9?n:n.ownerDocument;Cl||Wr==null||Wr!==vi(r)||(r=Wr,"selectionStart"in r&&Id(r)?r={start:r.selectionStart,end:r.selectionEnd}:(r=(r.ownerDocument&&r.ownerDocument.defaultView||window).getSelection(),r={anchorNode:r.anchorNode,anchorOffset:r.anchorOffset,focusNode:r.focusNode,focusOffset:r.focusOffset}),Ga&&lo(Ga,r)||(Ga=r,r=Si(Tl,"onSelect"),0<r.length&&(t=new Ld("onSelect","select",null,t,n),e.push({event:t,listeners:r}),t.target=Wr)))}function Do(e,t){var n={};return n[e.toLowerCase()]=t.toLowerCase(),n["Webkit"+e]="webkit"+t,n["Moz"+e]="moz"+t,n}var Ur={animationend:Do("Animation","AnimationEnd"),animationiteration:Do("Animation","AnimationIteration"),animationstart:Do("Animation","AnimationStart"),transitionend:Do("Transition","TransitionEnd")},Ts={},Yp={};Tn&&(Yp=document.createElement("div").style,"AnimationEvent"in window||(delete Ur.animationend.animation,delete Ur.animationiteration.animation,delete Ur.animationstart.animation),"TransitionEvent"in window||delete Ur.transitionend.transition);function Yi(e){if(Ts[e])return Ts[e];if(!Ur[e])return e;var t=Ur[e],n;for(n in t)if(t.hasOwnProperty(n)&&n in Yp)return Ts[e]=t[n];return e}var Qp=Yi("animationend"),qp=Yi("animationiteration"),Zp=Yi("animationstart"),Jp=Yi("transitionend"),ef=new Map,rh="abort auxClick cancel canPlay canPlayThrough click close contextMenu copy cut drag dragEnd dragEnter dragExit dragLeave dragOver dragStart drop durationChange emptied encrypted ended error gotPointerCapture input invalid keyDown keyPress keyUp load loadedData loadedMetadata loadStart lostPointerCapture mouseDown mouseMove mouseOut mouseOver mouseUp paste pause play playing pointerCancel pointerDown pointerMove pointerOut pointerOver pointerUp progress rateChange reset resize seeked seeking stalled submit suspend timeUpdate touchCancel touchEnd touchStart volumeChange scroll toggle touchMove waiting wheel".split(" ");function er(e,t){ef.set(e,t),yr(t,[e])}for(var Cs=0;Cs<rh.length;Cs++){var Rs=rh[Cs],Ug=Rs.toLowerCase(),Vg=Rs[0].toUpperCase()+Rs.slice(1);er(Ug,"on"+Vg)}er(Qp,"onAnimationEnd");er(qp,"onAnimationIteration");er(Zp,"onAnimationStart");er("dblclick","onDoubleClick");er("focusin","onFocus");er("focusout","onBlur");er(Jp,"onTransitionEnd");ia("onMouseEnter",["mouseout","mouseover"]);ia("onMouseLeave",["mouseout","mouseover"]);ia("onPointerEnter",["pointerout","pointerover"]);ia("onPointerLeave",["pointerout","pointerover"]);yr("onChange","change click focusin focusout input keydown keyup selectionchange".split(" "));yr("onSelect","focusout contextmenu dragend focusin keydown keyup mousedown mouseup selectionchange".split(" "));yr("onBeforeInput",["compositionend","keypress","textInput","paste"]);yr("onCompositionEnd","compositionend focusout keydown keypress keyup mousedown".split(" "));yr("onCompositionStart","compositionstart focusout keydown keypress keyup mousedown".split(" "));yr("onCompositionUpdate","compositionupdate focusout keydown keypress keyup mousedown".split(" "));var Da="abort canplay canplaythrough durationchange emptied encrypted ended error loadeddata loadedmetadata loadstart pause play playing progress ratechange resize seeked seeking stalled suspend timeupdate volumechange waiting".split(" "),Gg=new Set("cancel close invalid load scroll toggle".split(" ").concat(Da));function ah(e,t,n){var r=e.type||"unknown-event";e.currentTarget=n,Um(r,t,void 0,e),e.currentTarget=null}function tf(e,t){t=(t&4)!==0;for(var n=0;n<e.length;n++){var r=e[n],a=r.event;r=r.listeners;e:{var o=void 0;if(t)for(var i=r.length-1;0<=i;i--){var l=r[i],d=l.instance,u=l.currentTarget;if(l=l.listener,d!==o&&a.isPropagationStopped())break e;ah(a,l,u),o=d}else for(i=0;i<r.length;i++){if(l=r[i],d=l.instance,u=l.currentTarget,l=l.listener,d!==o&&a.isPropagationStopped())break e;ah(a,l,u),o=d}}}if(wi)throw e=bl,wi=!1,bl=null,e}function de(e,t){var n=t[Ll];n===void 0&&(n=t[Ll]=new Set);var r=e+"__bubble";n.has(r)||(nf(t,e,2,!1),n.add(r))}function _s(e,t,n){var r=0;t&&(r|=4),nf(n,e,r,t)}var $o="_reactListening"+Math.random().toString(36).slice(2);function co(e){if(!e[$o]){e[$o]=!0,dp.forEach(function(n){n!=="selectionchange"&&(Gg.has(n)||_s(n,!1,e),_s(n,!0,e))});var t=e.nodeType===9?e:e.ownerDocument;t===null||t[$o]||(t[$o]=!0,_s("selectionchange",!1,t))}}function nf(e,t,n,r){switch(Fp(t)){case 1:var a=ig;break;case 4:a=sg;break;default:a=Nd}n=a.bind(null,t,n,e),a=void 0,!yl||t!=="touchstart"&&t!=="touchmove"&&t!=="wheel"||(a=!0),r?a!==void 0?e.addEventListener(t,n,{capture:!0,passive:a}):e.addEventListener(t,n,!0):a!==void 0?e.addEventListener(t,n,{passive:a}):e.addEventListener(t,n,!1)}function Ns(e,t,n,r,a){var o=r;if(!(t&1)&&!(t&2)&&r!==null)e:for(;;){if(r===null)return;var i=r.tag;if(i===3||i===4){var l=r.stateNode.containerInfo;if(l===a||l.nodeType===8&&l.parentNode===a)break;if(i===4)for(i=r.return;i!==null;){var d=i.tag;if((d===3||d===4)&&(d=i.stateNode.containerInfo,d===a||d.nodeType===8&&d.parentNode===a))return;i=i.return}for(;l!==null;){if(i=dr(l),i===null)return;if(d=i.tag,d===5||d===6){r=o=i;continue e}l=l.parentNode}}r=r.return}Tp(function(){var u=o,g=Td(n),x=[];e:{var w=ef.get(e);if(w!==void 0){var E=Ld,R=e;switch(e){case"keypress":if(ai(n)===0)break e;case"keydown":case"keyup":E=kg;break;case"focusin":R="focus",E=ks;break;case"focusout":R="blur",E=ks;break;case"beforeblur":case"afterblur":E=ks;break;case"click":if(n.button===2)break e;case"auxclick":case"dblclick":case"mousedown":case"mousemove":case"mouseup":case"mouseout":case"mouseover":case"contextmenu":E=Gc;break;case"drag":case"dragend":case"dragenter":case"dragexit":case"dragleave":case"dragover":case"dragstart":case"drop":E=cg;break;case"touchcancel":case"touchend":case"touchmove":case"touchstart":E=Tg;break;case Qp:case qp:case Zp:E=pg;break;case Jp:E=Rg;break;case"scroll":E=lg;break;case"wheel":E=Ng;break;case"copy":case"cut":case"paste":E=mg;break;case"gotpointercapture":case"lostpointercapture":case"pointercancel":case"pointerdown":case"pointermove":case"pointerout":case"pointerover":case"pointerup":E=Xc}var C=(t&4)!==0,D=!C&&e==="scroll",h=C?w!==null?w+"Capture":null:w;C=[];for(var p=u,f;p!==null;){f=p;var m=f.stateNode;if(f.tag===5&&m!==null&&(f=m,h!==null&&(m=ro(p,h),m!=null&&C.push(ho(p,m,f)))),D)break;p=p.return}0<C.length&&(w=new E(w,R,null,n,g),x.push({event:w,listeners:C}))}}if(!(t&7)){e:{if(w=e==="mouseover"||e==="pointerover",E=e==="mouseout"||e==="pointerout",w&&n!==xl&&(R=n.relatedTarget||n.fromElement)&&(dr(R)||R[Cn]))break e;if((E||w)&&(w=g.window===g?g:(w=g.ownerDocument)?w.defaultView||w.parentWindow:window,E?(R=n.relatedTarget||n.toElement,E=u,R=R?dr(R):null,R!==null&&(D=br(R),R!==D||R.tag!==5&&R.tag!==6)&&(R=null)):(E=null,R=u),E!==R)){if(C=Gc,m="onMouseLeave",h="onMouseEnter",p="mouse",(e==="pointerout"||e==="pointerover")&&(C=Xc,m="onPointerLeave",h="onPointerEnter",p="pointer"),D=E==null?w:Vr(E),f=R==null?w:Vr(R),w=new C(m,p+"leave",E,n,g),w.target=D,w.relatedTarget=f,m=null,dr(g)===u&&(C=new C(h,p+"enter",R,n,g),C.target=f,C.relatedTarget=D,m=C),D=m,E&&R)t:{for(C=E,h=R,p=0,f=C;f;f=Sr(f))p++;for(f=0,m=h;m;m=Sr(m))f++;for(;0<p-f;)C=Sr(C),p--;for(;0<f-p;)h=Sr(h),f--;for(;p--;){if(C===h||h!==null&&C===h.alternate)break t;C=Sr(C),h=Sr(h)}C=null}else C=null;E!==null&&oh(x,w,E,C,!1),R!==null&&D!==null&&oh(x,D,R,C,!0)}}e:{if(w=u?Vr(u):window,E=w.nodeName&&w.nodeName.toLowerCase(),E==="select"||E==="input"&&w.type==="file")var y=Dg;else if(qc(w))if(Vp)y=Hg;else{y=zg;var s=$g}else(E=w.nodeName)&&E.toLowerCase()==="input"&&(w.type==="checkbox"||w.type==="radio")&&(y=Fg);if(y&&(y=y(e,u))){Up(x,y,n,g);break e}s&&s(e,w,u),e==="focusout"&&(s=w._wrapperState)&&s.controlled&&w.type==="number"&&pl(w,"number",w.value)}switch(s=u?Vr(u):window,e){case"focusin":(qc(s)||s.contentEditable==="true")&&(Wr=s,Tl=u,Ga=null);break;case"focusout":Ga=Tl=Wr=null;break;case"mousedown":Cl=!0;break;case"contextmenu":case"mouseup":case"dragend":Cl=!1,nh(x,n,g);break;case"selectionchange":if(Wg)break;case"keydown":case"keyup":nh(x,n,g)}var T;if(Pd)e:{switch(e){case"compositionstart":var A="onCompositionStart";break e;case"compositionend":A="onCompositionEnd";break e;case"compositionupdate":A="onCompositionUpdate";break e}A=void 0}else Br?Bp(e,n)&&(A="onCompositionEnd"):e==="keydown"&&n.keyCode===229&&(A="onCompositionStart");A&&(jp&&n.locale!=="ko"&&(Br||A!=="onCompositionStart"?A==="onCompositionEnd"&&Br&&(T=Hp()):(jn=g,Ad="value"in jn?jn.value:jn.textContent,Br=!0)),s=Si(u,A),0<s.length&&(A=new Kc(A,e,null,n,g),x.push({event:A,listeners:s}),T?A.data=T:(T=Wp(n),T!==null&&(A.data=T)))),(T=Lg?Og(e,n):Pg(e,n))&&(u=Si(u,"onBeforeInput"),0<u.length&&(g=new Kc("onBeforeInput","beforeinput",null,n,g),x.push({event:g,listeners:u}),g.data=T))}tf(x,t)})}function ho(e,t,n){return{instance:e,listener:t,currentTarget:n}}function Si(e,t){for(var n=t+"Capture",r=[];e!==null;){var a=e,o=a.stateNode;a.tag===5&&o!==null&&(a=o,o=ro(e,n),o!=null&&r.unshift(ho(e,o,a)),o=ro(e,t),o!=null&&r.push(ho(e,o,a))),e=e.return}return r}function Sr(e){if(e===null)return null;do e=e.return;while(e&&e.tag!==5);return e||null}function oh(e,t,n,r,a){for(var o=t._reactName,i=[];n!==null&&n!==r;){var l=n,d=l.alternate,u=l.stateNode;if(d!==null&&d===r)break;l.tag===5&&u!==null&&(l=u,a?(d=ro(n,o),d!=null&&i.unshift(ho(n,d,l))):a||(d=ro(n,o),d!=null&&i.push(ho(n,d,l)))),n=n.return}i.length!==0&&e.push({event:t,listeners:i})}var Kg=/\r\n?/g,Xg=/\u0000|\uFFFD/g;function ih(e){return(typeof e=="string"?e:""+e).replace(Kg,`
`).replace(Xg,"")}function zo(e,t,n){if(t=ih(t),ih(e)!==t&&n)throw Error(N(425))}function Ti(){}var Rl=null,_l=null;function Nl(e,t){return e==="textarea"||e==="noscript"||typeof t.children=="string"||typeof t.children=="number"||typeof t.dangerouslySetInnerHTML=="object"&&t.dangerouslySetInnerHTML!==null&&t.dangerouslySetInnerHTML.__html!=null}var Al=typeof setTimeout=="function"?setTimeout:void 0,Yg=typeof clearTimeout=="function"?clearTimeout:void 0,sh=typeof Promise=="function"?Promise:void 0,Qg=typeof queueMicrotask=="function"?queueMicrotask:typeof sh<"u"?function(e){return sh.resolve(null).then(e).catch(qg)}:Al;function qg(e){setTimeout(function(){throw e})}function As(e,t){var n=t,r=0;do{var a=n.nextSibling;if(e.removeChild(n),a&&a.nodeType===8)if(n=a.data,n==="/$"){if(r===0){e.removeChild(a),io(t);return}r--}else n!=="$"&&n!=="$?"&&n!=="$!"||r++;n=a}while(n);io(t)}function Gn(e){for(;e!=null;e=e.nextSibling){var t=e.nodeType;if(t===1||t===3)break;if(t===8){if(t=e.data,t==="$"||t==="$!"||t==="$?")break;if(t==="/$")return null}}return e}function lh(e){e=e.previousSibling;for(var t=0;e;){if(e.nodeType===8){var n=e.data;if(n==="$"||n==="$!"||n==="$?"){if(t===0)return e;t--}else n==="/$"&&t++}e=e.previousSibling}return null}var ga=Math.random().toString(36).slice(2),cn="__reactFiber$"+ga,uo="__reactProps$"+ga,Cn="__reactContainer$"+ga,Ll="__reactEvents$"+ga,Zg="__reactListeners$"+ga,Jg="__reactHandles$"+ga;function dr(e){var t=e[cn];if(t)return t;for(var n=e.parentNode;n;){if(t=n[Cn]||n[cn]){if(n=t.alternate,t.child!==null||n!==null&&n.child!==null)for(e=lh(e);e!==null;){if(n=e[cn])return n;e=lh(e)}return t}e=n,n=e.parentNode}return null}function So(e){return e=e[cn]||e[Cn],!e||e.tag!==5&&e.tag!==6&&e.tag!==13&&e.tag!==3?null:e}function Vr(e){if(e.tag===5||e.tag===6)return e.stateNode;throw Error(N(33))}function Qi(e){return e[uo]||null}var Ol=[],Gr=-1;function tr(e){return{current:e}}function ce(e){0>Gr||(e.current=Ol[Gr],Ol[Gr]=null,Gr--)}function le(e,t){Gr++,Ol[Gr]=e.current,e.current=t}var Zn={},Qe=tr(Zn),mt=tr(!1),mr=Zn;function sa(e,t){var n=e.type.contextTypes;if(!n)return Zn;var r=e.stateNode;if(r&&r.__reactInternalMemoizedUnmaskedChildContext===t)return r.__reactInternalMemoizedMaskedChildContext;var a={},o;for(o in n)a[o]=t[o];return r&&(e=e.stateNode,e.__reactInternalMemoizedUnmaskedChildContext=t,e.__reactInternalMemoizedMaskedChildContext=a),a}function gt(e){return e=e.childContextTypes,e!=null}function Ci(){ce(mt),ce(Qe)}function dh(e,t,n){if(Qe.current!==Zn)throw Error(N(168));le(Qe,t),le(mt,n)}function rf(e,t,n){var r=e.stateNode;if(t=t.childContextTypes,typeof r.getChildContext!="function")return n;r=r.getChildContext();for(var a in r)if(!(a in t))throw Error(N(108,$m(e)||"Unknown",a));return me({},n,r)}function Ri(e){return e=(e=e.stateNode)&&e.__reactInternalMemoizedMergedChildContext||Zn,mr=Qe.current,le(Qe,e),le(mt,mt.current),!0}function ch(e,t,n){var r=e.stateNode;if(!r)throw Error(N(169));n?(e=rf(e,t,mr),r.__reactInternalMemoizedMergedChildContext=e,ce(mt),ce(Qe),le(Qe,e)):ce(mt),le(mt,n)}var wn=null,qi=!1,Ls=!1;function af(e){wn===null?wn=[e]:wn.push(e)}function ev(e){qi=!0,af(e)}function nr(){if(!Ls&&wn!==null){Ls=!0;var e=0,t=ae;try{var n=wn;for(ae=1;e<n.length;e++){var r=n[e];do r=r(!0);while(r!==null)}wn=null,qi=!1}catch(a){throw wn!==null&&(wn=wn.slice(e+1)),Np(Cd,nr),a}finally{ae=t,Ls=!1}}return null}var Kr=[],Xr=0,_i=null,Ni=0,Dt=[],$t=0,gr=null,kn=1,En="";function sr(e,t){Kr[Xr++]=Ni,Kr[Xr++]=_i,_i=e,Ni=t}function of(e,t,n){Dt[$t++]=kn,Dt[$t++]=En,Dt[$t++]=gr,gr=e;var r=kn;e=En;var a=32-Jt(r)-1;r&=~(1<<a),n+=1;var o=32-Jt(t)+a;if(30<o){var i=a-a%5;o=(r&(1<<i)-1).toString(32),r>>=i,a-=i,kn=1<<32-Jt(t)+a|n<<a|r,En=o+e}else kn=1<<o|n<<a|r,En=e}function Md(e){e.return!==null&&(sr(e,1),of(e,1,0))}function Dd(e){for(;e===_i;)_i=Kr[--Xr],Kr[Xr]=null,Ni=Kr[--Xr],Kr[Xr]=null;for(;e===gr;)gr=Dt[--$t],Dt[$t]=null,En=Dt[--$t],Dt[$t]=null,kn=Dt[--$t],Dt[$t]=null}var _t=null,Rt=null,ue=!1,Qt=null;function sf(e,t){var n=Ht(5,null,null,0);n.elementType="DELETED",n.stateNode=t,n.return=e,t=e.deletions,t===null?(e.deletions=[n],e.flags|=16):t.push(n)}function hh(e,t){switch(e.tag){case 5:var n=e.type;return t=t.nodeType!==1||n.toLowerCase()!==t.nodeName.toLowerCase()?null:t,t!==null?(e.stateNode=t,_t=e,Rt=Gn(t.firstChild),!0):!1;case 6:return t=e.pendingProps===""||t.nodeType!==3?null:t,t!==null?(e.stateNode=t,_t=e,Rt=null,!0):!1;case 13:return t=t.nodeType!==8?null:t,t!==null?(n=gr!==null?{id:kn,overflow:En}:null,e.memoizedState={dehydrated:t,treeContext:n,retryLane:1073741824},n=Ht(18,null,null,0),n.stateNode=t,n.return=e,e.child=n,_t=e,Rt=null,!0):!1;default:return!1}}function Pl(e){return(e.mode&1)!==0&&(e.flags&128)===0}function Il(e){if(ue){var t=Rt;if(t){var n=t;if(!hh(e,t)){if(Pl(e))throw Error(N(418));t=Gn(n.nextSibling);var r=_t;t&&hh(e,t)?sf(r,n):(e.flags=e.flags&-4097|2,ue=!1,_t=e)}}else{if(Pl(e))throw Error(N(418));e.flags=e.flags&-4097|2,ue=!1,_t=e}}}function uh(e){for(e=e.return;e!==null&&e.tag!==5&&e.tag!==3&&e.tag!==13;)e=e.return;_t=e}function Fo(e){if(e!==_t)return!1;if(!ue)return uh(e),ue=!0,!1;var t;if((t=e.tag!==3)&&!(t=e.tag!==5)&&(t=e.type,t=t!=="head"&&t!=="body"&&!Nl(e.type,e.memoizedProps)),t&&(t=Rt)){if(Pl(e))throw lf(),Error(N(418));for(;t;)sf(e,t),t=Gn(t.nextSibling)}if(uh(e),e.tag===13){if(e=e.memoizedState,e=e!==null?e.dehydrated:null,!e)throw Error(N(317));e:{for(e=e.nextSibling,t=0;e;){if(e.nodeType===8){var n=e.data;if(n==="/$"){if(t===0){Rt=Gn(e.nextSibling);break e}t--}else n!=="$"&&n!=="$!"&&n!=="$?"||t++}e=e.nextSibling}Rt=null}}else Rt=_t?Gn(e.stateNode.nextSibling):null;return!0}function lf(){for(var e=Rt;e;)e=Gn(e.nextSibling)}function la(){Rt=_t=null,ue=!1}function $d(e){Qt===null?Qt=[e]:Qt.push(e)}var tv=An.ReactCurrentBatchConfig;function ka(e,t,n){if(e=n.ref,e!==null&&typeof e!="function"&&typeof e!="object"){if(n._owner){if(n=n._owner,n){if(n.tag!==1)throw Error(N(309));var r=n.stateNode}if(!r)throw Error(N(147,e));var a=r,o=""+e;return t!==null&&t.ref!==null&&typeof t.ref=="function"&&t.ref._stringRef===o?t.ref:(t=function(i){var l=a.refs;i===null?delete l[o]:l[o]=i},t._stringRef=o,t)}if(typeof e!="string")throw Error(N(284));if(!n._owner)throw Error(N(290,e))}return e}function Ho(e,t){throw e=Object.prototype.toString.call(t),Error(N(31,e==="[object Object]"?"object with keys {"+Object.keys(t).join(", ")+"}":e))}function ph(e){var t=e._init;return t(e._payload)}function df(e){function t(h,p){if(e){var f=h.deletions;f===null?(h.deletions=[p],h.flags|=16):f.push(p)}}function n(h,p){if(!e)return null;for(;p!==null;)t(h,p),p=p.sibling;return null}function r(h,p){for(h=new Map;p!==null;)p.key!==null?h.set(p.key,p):h.set(p.index,p),p=p.sibling;return h}function a(h,p){return h=Qn(h,p),h.index=0,h.sibling=null,h}function o(h,p,f){return h.index=f,e?(f=h.alternate,f!==null?(f=f.index,f<p?(h.flags|=2,p):f):(h.flags|=2,p)):(h.flags|=1048576,p)}function i(h){return e&&h.alternate===null&&(h.flags|=2),h}function l(h,p,f,m){return p===null||p.tag!==6?(p=zs(f,h.mode,m),p.return=h,p):(p=a(p,f),p.return=h,p)}function d(h,p,f,m){var y=f.type;return y===jr?g(h,p,f.props.children,m,f.key):p!==null&&(p.elementType===y||typeof y=="object"&&y!==null&&y.$$typeof===Dn&&ph(y)===p.type)?(m=a(p,f.props),m.ref=ka(h,p,f),m.return=h,m):(m=hi(f.type,f.key,f.props,null,h.mode,m),m.ref=ka(h,p,f),m.return=h,m)}function u(h,p,f,m){return p===null||p.tag!==4||p.stateNode.containerInfo!==f.containerInfo||p.stateNode.implementation!==f.implementation?(p=Fs(f,h.mode,m),p.return=h,p):(p=a(p,f.children||[]),p.return=h,p)}function g(h,p,f,m,y){return p===null||p.tag!==7?(p=pr(f,h.mode,m,y),p.return=h,p):(p=a(p,f),p.return=h,p)}function x(h,p,f){if(typeof p=="string"&&p!==""||typeof p=="number")return p=zs(""+p,h.mode,f),p.return=h,p;if(typeof p=="object"&&p!==null){switch(p.$$typeof){case No:return f=hi(p.type,p.key,p.props,null,h.mode,f),f.ref=ka(h,null,p),f.return=h,f;case Hr:return p=Fs(p,h.mode,f),p.return=h,p;case Dn:var m=p._init;return x(h,m(p._payload),f)}if(Ia(p)||va(p))return p=pr(p,h.mode,f,null),p.return=h,p;Ho(h,p)}return null}function w(h,p,f,m){var y=p!==null?p.key:null;if(typeof f=="string"&&f!==""||typeof f=="number")return y!==null?null:l(h,p,""+f,m);if(typeof f=="object"&&f!==null){switch(f.$$typeof){case No:return f.key===y?d(h,p,f,m):null;case Hr:return f.key===y?u(h,p,f,m):null;case Dn:return y=f._init,w(h,p,y(f._payload),m)}if(Ia(f)||va(f))return y!==null?null:g(h,p,f,m,null);Ho(h,f)}return null}function E(h,p,f,m,y){if(typeof m=="string"&&m!==""||typeof m=="number")return h=h.get(f)||null,l(p,h,""+m,y);if(typeof m=="object"&&m!==null){switch(m.$$typeof){case No:return h=h.get(m.key===null?f:m.key)||null,d(p,h,m,y);case Hr:return h=h.get(m.key===null?f:m.key)||null,u(p,h,m,y);case Dn:var s=m._init;return E(h,p,f,s(m._payload),y)}if(Ia(m)||va(m))return h=h.get(f)||null,g(p,h,m,y,null);Ho(p,m)}return null}function R(h,p,f,m){for(var y=null,s=null,T=p,A=p=0,$=null;T!==null&&A<f.length;A++){T.index>A?($=T,T=null):$=T.sibling;var P=w(h,T,f[A],m);if(P===null){T===null&&(T=$);break}e&&T&&P.alternate===null&&t(h,T),p=o(P,p,A),s===null?y=P:s.sibling=P,s=P,T=$}if(A===f.length)return n(h,T),ue&&sr(h,A),y;if(T===null){for(;A<f.length;A++)T=x(h,f[A],m),T!==null&&(p=o(T,p,A),s===null?y=T:s.sibling=T,s=T);return ue&&sr(h,A),y}for(T=r(h,T);A<f.length;A++)$=E(T,h,A,f[A],m),$!==null&&(e&&$.alternate!==null&&T.delete($.key===null?A:$.key),p=o($,p,A),s===null?y=$:s.sibling=$,s=$);return e&&T.forEach(function(B){return t(h,B)}),ue&&sr(h,A),y}function C(h,p,f,m){var y=va(f);if(typeof y!="function")throw Error(N(150));if(f=y.call(f),f==null)throw Error(N(151));for(var s=y=null,T=p,A=p=0,$=null,P=f.next();T!==null&&!P.done;A++,P=f.next()){T.index>A?($=T,T=null):$=T.sibling;var B=w(h,T,P.value,m);if(B===null){T===null&&(T=$);break}e&&T&&B.alternate===null&&t(h,T),p=o(B,p,A),s===null?y=B:s.sibling=B,s=B,T=$}if(P.done)return n(h,T),ue&&sr(h,A),y;if(T===null){for(;!P.done;A++,P=f.next())P=x(h,P.value,m),P!==null&&(p=o(P,p,A),s===null?y=P:s.sibling=P,s=P);return ue&&sr(h,A),y}for(T=r(h,T);!P.done;A++,P=f.next())P=E(T,h,A,P.value,m),P!==null&&(e&&P.alternate!==null&&T.delete(P.key===null?A:P.key),p=o(P,p,A),s===null?y=P:s.sibling=P,s=P);return e&&T.forEach(function(ge){return t(h,ge)}),ue&&sr(h,A),y}function D(h,p,f,m){if(typeof f=="object"&&f!==null&&f.type===jr&&f.key===null&&(f=f.props.children),typeof f=="object"&&f!==null){switch(f.$$typeof){case No:e:{for(var y=f.key,s=p;s!==null;){if(s.key===y){if(y=f.type,y===jr){if(s.tag===7){n(h,s.sibling),p=a(s,f.props.children),p.return=h,h=p;break e}}else if(s.elementType===y||typeof y=="object"&&y!==null&&y.$$typeof===Dn&&ph(y)===s.type){n(h,s.sibling),p=a(s,f.props),p.ref=ka(h,s,f),p.return=h,h=p;break e}n(h,s);break}else t(h,s);s=s.sibling}f.type===jr?(p=pr(f.props.children,h.mode,m,f.key),p.return=h,h=p):(m=hi(f.type,f.key,f.props,null,h.mode,m),m.ref=ka(h,p,f),m.return=h,h=m)}return i(h);case Hr:e:{for(s=f.key;p!==null;){if(p.key===s)if(p.tag===4&&p.stateNode.containerInfo===f.containerInfo&&p.stateNode.implementation===f.implementation){n(h,p.sibling),p=a(p,f.children||[]),p.return=h,h=p;break e}else{n(h,p);break}else t(h,p);p=p.sibling}p=Fs(f,h.mode,m),p.return=h,h=p}return i(h);case Dn:return s=f._init,D(h,p,s(f._payload),m)}if(Ia(f))return R(h,p,f,m);if(va(f))return C(h,p,f,m);Ho(h,f)}return typeof f=="string"&&f!==""||typeof f=="number"?(f=""+f,p!==null&&p.tag===6?(n(h,p.sibling),p=a(p,f),p.return=h,h=p):(n(h,p),p=zs(f,h.mode,m),p.return=h,h=p),i(h)):n(h,p)}return D}var da=df(!0),cf=df(!1),Ai=tr(null),Li=null,Yr=null,zd=null;function Fd(){zd=Yr=Li=null}function Hd(e){var t=Ai.current;ce(Ai),e._currentValue=t}function Ml(e,t,n){for(;e!==null;){var r=e.alternate;if((e.childLanes&t)!==t?(e.childLanes|=t,r!==null&&(r.childLanes|=t)):r!==null&&(r.childLanes&t)!==t&&(r.childLanes|=t),e===n)break;e=e.return}}function ra(e,t){Li=e,zd=Yr=null,e=e.dependencies,e!==null&&e.firstContext!==null&&(e.lanes&t&&(ft=!0),e.firstContext=null)}function Wt(e){var t=e._currentValue;if(zd!==e)if(e={context:e,memoizedValue:t,next:null},Yr===null){if(Li===null)throw Error(N(308));Yr=e,Li.dependencies={lanes:0,firstContext:e}}else Yr=Yr.next=e;return t}var cr=null;function jd(e){cr===null?cr=[e]:cr.push(e)}function hf(e,t,n,r){var a=t.interleaved;return a===null?(n.next=n,jd(t)):(n.next=a.next,a.next=n),t.interleaved=n,Rn(e,r)}function Rn(e,t){e.lanes|=t;var n=e.alternate;for(n!==null&&(n.lanes|=t),n=e,e=e.return;e!==null;)e.childLanes|=t,n=e.alternate,n!==null&&(n.childLanes|=t),n=e,e=e.return;return n.tag===3?n.stateNode:null}var $n=!1;function Bd(e){e.updateQueue={baseState:e.memoizedState,firstBaseUpdate:null,lastBaseUpdate:null,shared:{pending:null,interleaved:null,lanes:0},effects:null}}function uf(e,t){e=e.updateQueue,t.updateQueue===e&&(t.updateQueue={baseState:e.baseState,firstBaseUpdate:e.firstBaseUpdate,lastBaseUpdate:e.lastBaseUpdate,shared:e.shared,effects:e.effects})}function Sn(e,t){return{eventTime:e,lane:t,tag:0,payload:null,callback:null,next:null}}function Kn(e,t,n){var r=e.updateQueue;if(r===null)return null;if(r=r.shared,ne&2){var a=r.pending;return a===null?t.next=t:(t.next=a.next,a.next=t),r.pending=t,Rn(e,n)}return a=r.interleaved,a===null?(t.next=t,jd(r)):(t.next=a.next,a.next=t),r.interleaved=t,Rn(e,n)}function oi(e,t,n){if(t=t.updateQueue,t!==null&&(t=t.shared,(n&4194240)!==0)){var r=t.lanes;r&=e.pendingLanes,n|=r,t.lanes=n,Rd(e,n)}}function fh(e,t){var n=e.updateQueue,r=e.alternate;if(r!==null&&(r=r.updateQueue,n===r)){var a=null,o=null;if(n=n.firstBaseUpdate,n!==null){do{var i={eventTime:n.eventTime,lane:n.lane,tag:n.tag,payload:n.payload,callback:n.callback,next:null};o===null?a=o=i:o=o.next=i,n=n.next}while(n!==null);o===null?a=o=t:o=o.next=t}else a=o=t;n={baseState:r.baseState,firstBaseUpdate:a,lastBaseUpdate:o,shared:r.shared,effects:r.effects},e.updateQueue=n;return}e=n.lastBaseUpdate,e===null?n.firstBaseUpdate=t:e.next=t,n.lastBaseUpdate=t}function Oi(e,t,n,r){var a=e.updateQueue;$n=!1;var o=a.firstBaseUpdate,i=a.lastBaseUpdate,l=a.shared.pending;if(l!==null){a.shared.pending=null;var d=l,u=d.next;d.next=null,i===null?o=u:i.next=u,i=d;var g=e.alternate;g!==null&&(g=g.updateQueue,l=g.lastBaseUpdate,l!==i&&(l===null?g.firstBaseUpdate=u:l.next=u,g.lastBaseUpdate=d))}if(o!==null){var x=a.baseState;i=0,g=u=d=null,l=o;do{var w=l.lane,E=l.eventTime;if((r&w)===w){g!==null&&(g=g.next={eventTime:E,lane:0,tag:l.tag,payload:l.payload,callback:l.callback,next:null});e:{var R=e,C=l;switch(w=t,E=n,C.tag){case 1:if(R=C.payload,typeof R=="function"){x=R.call(E,x,w);break e}x=R;break e;case 3:R.flags=R.flags&-65537|128;case 0:if(R=C.payload,w=typeof R=="function"?R.call(E,x,w):R,w==null)break e;x=me({},x,w);break e;case 2:$n=!0}}l.callback!==null&&l.lane!==0&&(e.flags|=64,w=a.effects,w===null?a.effects=[l]:w.push(l))}else E={eventTime:E,lane:w,tag:l.tag,payload:l.payload,callback:l.callback,next:null},g===null?(u=g=E,d=x):g=g.next=E,i|=w;if(l=l.next,l===null){if(l=a.shared.pending,l===null)break;w=l,l=w.next,w.next=null,a.lastBaseUpdate=w,a.shared.pending=null}}while(!0);if(g===null&&(d=x),a.baseState=d,a.firstBaseUpdate=u,a.lastBaseUpdate=g,t=a.shared.interleaved,t!==null){a=t;do i|=a.lane,a=a.next;while(a!==t)}else o===null&&(a.shared.lanes=0);xr|=i,e.lanes=i,e.memoizedState=x}}function mh(e,t,n){if(e=t.effects,t.effects=null,e!==null)for(t=0;t<e.length;t++){var r=e[t],a=r.callback;if(a!==null){if(r.callback=null,r=n,typeof a!="function")throw Error(N(191,a));a.call(r)}}}var To={},un=tr(To),po=tr(To),fo=tr(To);function hr(e){if(e===To)throw Error(N(174));return e}function Wd(e,t){switch(le(fo,t),le(po,e),le(un,To),e=t.nodeType,e){case 9:case 11:t=(t=t.documentElement)?t.namespaceURI:ml(null,"");break;default:e=e===8?t.parentNode:t,t=e.namespaceURI||null,e=e.tagName,t=ml(t,e)}ce(un),le(un,t)}function ca(){ce(un),ce(po),ce(fo)}function pf(e){hr(fo.current);var t=hr(un.current),n=ml(t,e.type);t!==n&&(le(po,e),le(un,n))}function Ud(e){po.current===e&&(ce(un),ce(po))}var pe=tr(0);function Pi(e){for(var t=e;t!==null;){if(t.tag===13){var n=t.memoizedState;if(n!==null&&(n=n.dehydrated,n===null||n.data==="$?"||n.data==="$!"))return t}else if(t.tag===19&&t.memoizedProps.revealOrder!==void 0){if(t.flags&128)return t}else if(t.child!==null){t.child.return=t,t=t.child;continue}if(t===e)break;for(;t.sibling===null;){if(t.return===null||t.return===e)return null;t=t.return}t.sibling.return=t.return,t=t.sibling}return null}var Os=[];function Vd(){for(var e=0;e<Os.length;e++)Os[e]._workInProgressVersionPrimary=null;Os.length=0}var ii=An.ReactCurrentDispatcher,Ps=An.ReactCurrentBatchConfig,vr=0,fe=null,Pe=null,$e=null,Ii=!1,Ka=!1,mo=0,nv=0;function Ke(){throw Error(N(321))}function Gd(e,t){if(t===null)return!1;for(var n=0;n<t.length&&n<e.length;n++)if(!tn(e[n],t[n]))return!1;return!0}function Kd(e,t,n,r,a,o){if(vr=o,fe=t,t.memoizedState=null,t.updateQueue=null,t.lanes=0,ii.current=e===null||e.memoizedState===null?iv:sv,e=n(r,a),Ka){o=0;do{if(Ka=!1,mo=0,25<=o)throw Error(N(301));o+=1,$e=Pe=null,t.updateQueue=null,ii.current=lv,e=n(r,a)}while(Ka)}if(ii.current=Mi,t=Pe!==null&&Pe.next!==null,vr=0,$e=Pe=fe=null,Ii=!1,t)throw Error(N(300));return e}function Xd(){var e=mo!==0;return mo=0,e}function ln(){var e={memoizedState:null,baseState:null,baseQueue:null,queue:null,next:null};return $e===null?fe.memoizedState=$e=e:$e=$e.next=e,$e}function Ut(){if(Pe===null){var e=fe.alternate;e=e!==null?e.memoizedState:null}else e=Pe.next;var t=$e===null?fe.memoizedState:$e.next;if(t!==null)$e=t,Pe=e;else{if(e===null)throw Error(N(310));Pe=e,e={memoizedState:Pe.memoizedState,baseState:Pe.baseState,baseQueue:Pe.baseQueue,queue:Pe.queue,next:null},$e===null?fe.memoizedState=$e=e:$e=$e.next=e}return $e}function go(e,t){return typeof t=="function"?t(e):t}function Is(e){var t=Ut(),n=t.queue;if(n===null)throw Error(N(311));n.lastRenderedReducer=e;var r=Pe,a=r.baseQueue,o=n.pending;if(o!==null){if(a!==null){var i=a.next;a.next=o.next,o.next=i}r.baseQueue=a=o,n.pending=null}if(a!==null){o=a.next,r=r.baseState;var l=i=null,d=null,u=o;do{var g=u.lane;if((vr&g)===g)d!==null&&(d=d.next={lane:0,action:u.action,hasEagerState:u.hasEagerState,eagerState:u.eagerState,next:null}),r=u.hasEagerState?u.eagerState:e(r,u.action);else{var x={lane:g,action:u.action,hasEagerState:u.hasEagerState,eagerState:u.eagerState,next:null};d===null?(l=d=x,i=r):d=d.next=x,fe.lanes|=g,xr|=g}u=u.next}while(u!==null&&u!==o);d===null?i=r:d.next=l,tn(r,t.memoizedState)||(ft=!0),t.memoizedState=r,t.baseState=i,t.baseQueue=d,n.lastRenderedState=r}if(e=n.interleaved,e!==null){a=e;do o=a.lane,fe.lanes|=o,xr|=o,a=a.next;while(a!==e)}else a===null&&(n.lanes=0);return[t.memoizedState,n.dispatch]}function Ms(e){var t=Ut(),n=t.queue;if(n===null)throw Error(N(311));n.lastRenderedReducer=e;var r=n.dispatch,a=n.pending,o=t.memoizedState;if(a!==null){n.pending=null;var i=a=a.next;do o=e(o,i.action),i=i.next;while(i!==a);tn(o,t.memoizedState)||(ft=!0),t.memoizedState=o,t.baseQueue===null&&(t.baseState=o),n.lastRenderedState=o}return[o,r]}function ff(){}function mf(e,t){var n=fe,r=Ut(),a=t(),o=!tn(r.memoizedState,a);if(o&&(r.memoizedState=a,ft=!0),r=r.queue,Yd(xf.bind(null,n,r,e),[e]),r.getSnapshot!==t||o||$e!==null&&$e.memoizedState.tag&1){if(n.flags|=2048,vo(9,vf.bind(null,n,r,a,t),void 0,null),Fe===null)throw Error(N(349));vr&30||gf(n,t,a)}return a}function gf(e,t,n){e.flags|=16384,e={getSnapshot:t,value:n},t=fe.updateQueue,t===null?(t={lastEffect:null,stores:null},fe.updateQueue=t,t.stores=[e]):(n=t.stores,n===null?t.stores=[e]:n.push(e))}function vf(e,t,n,r){t.value=n,t.getSnapshot=r,wf(t)&&yf(e)}function xf(e,t,n){return n(function(){wf(t)&&yf(e)})}function wf(e){var t=e.getSnapshot;e=e.value;try{var n=t();return!tn(e,n)}catch{return!0}}function yf(e){var t=Rn(e,1);t!==null&&en(t,e,1,-1)}function gh(e){var t=ln();return typeof e=="function"&&(e=e()),t.memoizedState=t.baseState=e,e={pending:null,interleaved:null,lanes:0,dispatch:null,lastRenderedReducer:go,lastRenderedState:e},t.queue=e,e=e.dispatch=ov.bind(null,fe,e),[t.memoizedState,e]}function vo(e,t,n,r){return e={tag:e,create:t,destroy:n,deps:r,next:null},t=fe.updateQueue,t===null?(t={lastEffect:null,stores:null},fe.updateQueue=t,t.lastEffect=e.next=e):(n=t.lastEffect,n===null?t.lastEffect=e.next=e:(r=n.next,n.next=e,e.next=r,t.lastEffect=e)),e}function bf(){return Ut().memoizedState}function si(e,t,n,r){var a=ln();fe.flags|=e,a.memoizedState=vo(1|t,n,void 0,r===void 0?null:r)}function Zi(e,t,n,r){var a=Ut();r=r===void 0?null:r;var o=void 0;if(Pe!==null){var i=Pe.memoizedState;if(o=i.destroy,r!==null&&Gd(r,i.deps)){a.memoizedState=vo(t,n,o,r);return}}fe.flags|=e,a.memoizedState=vo(1|t,n,o,r)}function vh(e,t){return si(8390656,8,e,t)}function Yd(e,t){return Zi(2048,8,e,t)}function kf(e,t){return Zi(4,2,e,t)}function Ef(e,t){return Zi(4,4,e,t)}function Sf(e,t){if(typeof t=="function")return e=e(),t(e),function(){t(null)};if(t!=null)return e=e(),t.current=e,function(){t.current=null}}function Tf(e,t,n){return n=n!=null?n.concat([e]):null,Zi(4,4,Sf.bind(null,t,e),n)}function Qd(){}function Cf(e,t){var n=Ut();t=t===void 0?null:t;var r=n.memoizedState;return r!==null&&t!==null&&Gd(t,r[1])?r[0]:(n.memoizedState=[e,t],e)}function Rf(e,t){var n=Ut();t=t===void 0?null:t;var r=n.memoizedState;return r!==null&&t!==null&&Gd(t,r[1])?r[0]:(e=e(),n.memoizedState=[e,t],e)}function _f(e,t,n){return vr&21?(tn(n,t)||(n=Op(),fe.lanes|=n,xr|=n,e.baseState=!0),t):(e.baseState&&(e.baseState=!1,ft=!0),e.memoizedState=n)}function rv(e,t){var n=ae;ae=n!==0&&4>n?n:4,e(!0);var r=Ps.transition;Ps.transition={};try{e(!1),t()}finally{ae=n,Ps.transition=r}}function Nf(){return Ut().memoizedState}function av(e,t,n){var r=Yn(e);if(n={lane:r,action:n,hasEagerState:!1,eagerState:null,next:null},Af(e))Lf(t,n);else if(n=hf(e,t,n,r),n!==null){var a=at();en(n,e,r,a),Of(n,t,r)}}function ov(e,t,n){var r=Yn(e),a={lane:r,action:n,hasEagerState:!1,eagerState:null,next:null};if(Af(e))Lf(t,a);else{var o=e.alternate;if(e.lanes===0&&(o===null||o.lanes===0)&&(o=t.lastRenderedReducer,o!==null))try{var i=t.lastRenderedState,l=o(i,n);if(a.hasEagerState=!0,a.eagerState=l,tn(l,i)){var d=t.interleaved;d===null?(a.next=a,jd(t)):(a.next=d.next,d.next=a),t.interleaved=a;return}}catch{}finally{}n=hf(e,t,a,r),n!==null&&(a=at(),en(n,e,r,a),Of(n,t,r))}}function Af(e){var t=e.alternate;return e===fe||t!==null&&t===fe}function Lf(e,t){Ka=Ii=!0;var n=e.pending;n===null?t.next=t:(t.next=n.next,n.next=t),e.pending=t}function Of(e,t,n){if(n&4194240){var r=t.lanes;r&=e.pendingLanes,n|=r,t.lanes=n,Rd(e,n)}}var Mi={readContext:Wt,useCallback:Ke,useContext:Ke,useEffect:Ke,useImperativeHandle:Ke,useInsertionEffect:Ke,useLayoutEffect:Ke,useMemo:Ke,useReducer:Ke,useRef:Ke,useState:Ke,useDebugValue:Ke,useDeferredValue:Ke,useTransition:Ke,useMutableSource:Ke,useSyncExternalStore:Ke,useId:Ke,unstable_isNewReconciler:!1},iv={readContext:Wt,useCallback:function(e,t){return ln().memoizedState=[e,t===void 0?null:t],e},useContext:Wt,useEffect:vh,useImperativeHandle:function(e,t,n){return n=n!=null?n.concat([e]):null,si(4194308,4,Sf.bind(null,t,e),n)},useLayoutEffect:function(e,t){return si(4194308,4,e,t)},useInsertionEffect:function(e,t){return si(4,2,e,t)},useMemo:function(e,t){var n=ln();return t=t===void 0?null:t,e=e(),n.memoizedState=[e,t],e},useReducer:function(e,t,n){var r=ln();return t=n!==void 0?n(t):t,r.memoizedState=r.baseState=t,e={pending:null,interleaved:null,lanes:0,dispatch:null,lastRenderedReducer:e,lastRenderedState:t},r.queue=e,e=e.dispatch=av.bind(null,fe,e),[r.memoizedState,e]},useRef:function(e){var t=ln();return e={current:e},t.memoizedState=e},useState:gh,useDebugValue:Qd,useDeferredValue:function(e){return ln().memoizedState=e},useTransition:function(){var e=gh(!1),t=e[0];return e=rv.bind(null,e[1]),ln().memoizedState=e,[t,e]},useMutableSource:function(){},useSyncExternalStore:function(e,t,n){var r=fe,a=ln();if(ue){if(n===void 0)throw Error(N(407));n=n()}else{if(n=t(),Fe===null)throw Error(N(349));vr&30||gf(r,t,n)}a.memoizedState=n;var o={value:n,getSnapshot:t};return a.queue=o,vh(xf.bind(null,r,o,e),[e]),r.flags|=2048,vo(9,vf.bind(null,r,o,n,t),void 0,null),n},useId:function(){var e=ln(),t=Fe.identifierPrefix;if(ue){var n=En,r=kn;n=(r&~(1<<32-Jt(r)-1)).toString(32)+n,t=":"+t+"R"+n,n=mo++,0<n&&(t+="H"+n.toString(32)),t+=":"}else n=nv++,t=":"+t+"r"+n.toString(32)+":";return e.memoizedState=t},unstable_isNewReconciler:!1},sv={readContext:Wt,useCallback:Cf,useContext:Wt,useEffect:Yd,useImperativeHandle:Tf,useInsertionEffect:kf,useLayoutEffect:Ef,useMemo:Rf,useReducer:Is,useRef:bf,useState:function(){return Is(go)},useDebugValue:Qd,useDeferredValue:function(e){var t=Ut();return _f(t,Pe.memoizedState,e)},useTransition:function(){var e=Is(go)[0],t=Ut().memoizedState;return[e,t]},useMutableSource:ff,useSyncExternalStore:mf,useId:Nf,unstable_isNewReconciler:!1},lv={readContext:Wt,useCallback:Cf,useContext:Wt,useEffect:Yd,useImperativeHandle:Tf,useInsertionEffect:kf,useLayoutEffect:Ef,useMemo:Rf,useReducer:Ms,useRef:bf,useState:function(){return Ms(go)},useDebugValue:Qd,useDeferredValue:function(e){var t=Ut();return Pe===null?t.memoizedState=e:_f(t,Pe.memoizedState,e)},useTransition:function(){var e=Ms(go)[0],t=Ut().memoizedState;return[e,t]},useMutableSource:ff,useSyncExternalStore:mf,useId:Nf,unstable_isNewReconciler:!1};function Xt(e,t){if(e&&e.defaultProps){t=me({},t),e=e.defaultProps;for(var n in e)t[n]===void 0&&(t[n]=e[n]);return t}return t}function Dl(e,t,n,r){t=e.memoizedState,n=n(r,t),n=n==null?t:me({},t,n),e.memoizedState=n,e.lanes===0&&(e.updateQueue.baseState=n)}var Ji={isMounted:function(e){return(e=e._reactInternals)?br(e)===e:!1},enqueueSetState:function(e,t,n){e=e._reactInternals;var r=at(),a=Yn(e),o=Sn(r,a);o.payload=t,n!=null&&(o.callback=n),t=Kn(e,o,a),t!==null&&(en(t,e,a,r),oi(t,e,a))},enqueueReplaceState:function(e,t,n){e=e._reactInternals;var r=at(),a=Yn(e),o=Sn(r,a);o.tag=1,o.payload=t,n!=null&&(o.callback=n),t=Kn(e,o,a),t!==null&&(en(t,e,a,r),oi(t,e,a))},enqueueForceUpdate:function(e,t){e=e._reactInternals;var n=at(),r=Yn(e),a=Sn(n,r);a.tag=2,t!=null&&(a.callback=t),t=Kn(e,a,r),t!==null&&(en(t,e,r,n),oi(t,e,r))}};function xh(e,t,n,r,a,o,i){return e=e.stateNode,typeof e.shouldComponentUpdate=="function"?e.shouldComponentUpdate(r,o,i):t.prototype&&t.prototype.isPureReactComponent?!lo(n,r)||!lo(a,o):!0}function Pf(e,t,n){var r=!1,a=Zn,o=t.contextType;return typeof o=="object"&&o!==null?o=Wt(o):(a=gt(t)?mr:Qe.current,r=t.contextTypes,o=(r=r!=null)?sa(e,a):Zn),t=new t(n,o),e.memoizedState=t.state!==null&&t.state!==void 0?t.state:null,t.updater=Ji,e.stateNode=t,t._reactInternals=e,r&&(e=e.stateNode,e.__reactInternalMemoizedUnmaskedChildContext=a,e.__reactInternalMemoizedMaskedChildContext=o),t}function wh(e,t,n,r){e=t.state,typeof t.componentWillReceiveProps=="function"&&t.componentWillReceiveProps(n,r),typeof t.UNSAFE_componentWillReceiveProps=="function"&&t.UNSAFE_componentWillReceiveProps(n,r),t.state!==e&&Ji.enqueueReplaceState(t,t.state,null)}function $l(e,t,n,r){var a=e.stateNode;a.props=n,a.state=e.memoizedState,a.refs={},Bd(e);var o=t.contextType;typeof o=="object"&&o!==null?a.context=Wt(o):(o=gt(t)?mr:Qe.current,a.context=sa(e,o)),a.state=e.memoizedState,o=t.getDerivedStateFromProps,typeof o=="function"&&(Dl(e,t,o,n),a.state=e.memoizedState),typeof t.getDerivedStateFromProps=="function"||typeof a.getSnapshotBeforeUpdate=="function"||typeof a.UNSAFE_componentWillMount!="function"&&typeof a.componentWillMount!="function"||(t=a.state,typeof a.componentWillMount=="function"&&a.componentWillMount(),typeof a.UNSAFE_componentWillMount=="function"&&a.UNSAFE_componentWillMount(),t!==a.state&&Ji.enqueueReplaceState(a,a.state,null),Oi(e,n,a,r),a.state=e.memoizedState),typeof a.componentDidMount=="function"&&(e.flags|=4194308)}function ha(e,t){try{var n="",r=t;do n+=Dm(r),r=r.return;while(r);var a=n}catch(o){a=`
Error generating stack: `+o.message+`
`+o.stack}return{value:e,source:t,stack:a,digest:null}}function Ds(e,t,n){return{value:e,source:null,stack:n??null,digest:t??null}}function zl(e,t){try{console.error(t.value)}catch(n){setTimeout(function(){throw n})}}var dv=typeof WeakMap=="function"?WeakMap:Map;function If(e,t,n){n=Sn(-1,n),n.tag=3,n.payload={element:null};var r=t.value;return n.callback=function(){$i||($i=!0,Xl=r),zl(e,t)},n}function Mf(e,t,n){n=Sn(-1,n),n.tag=3;var r=e.type.getDerivedStateFromError;if(typeof r=="function"){var a=t.value;n.payload=function(){return r(a)},n.callback=function(){zl(e,t)}}var o=e.stateNode;return o!==null&&typeof o.componentDidCatch=="function"&&(n.callback=function(){zl(e,t),typeof r!="function"&&(Xn===null?Xn=new Set([this]):Xn.add(this));var i=t.stack;this.componentDidCatch(t.value,{componentStack:i!==null?i:""})}),n}function yh(e,t,n){var r=e.pingCache;if(r===null){r=e.pingCache=new dv;var a=new Set;r.set(t,a)}else a=r.get(t),a===void 0&&(a=new Set,r.set(t,a));a.has(n)||(a.add(n),e=Ev.bind(null,e,t,n),t.then(e,e))}function bh(e){do{var t;if((t=e.tag===13)&&(t=e.memoizedState,t=t!==null?t.dehydrated!==null:!0),t)return e;e=e.return}while(e!==null);return null}function kh(e,t,n,r,a){return e.mode&1?(e.flags|=65536,e.lanes=a,e):(e===t?e.flags|=65536:(e.flags|=128,n.flags|=131072,n.flags&=-52805,n.tag===1&&(n.alternate===null?n.tag=17:(t=Sn(-1,1),t.tag=2,Kn(n,t,1))),n.lanes|=1),e)}var cv=An.ReactCurrentOwner,ft=!1;function rt(e,t,n,r){t.child=e===null?cf(t,null,n,r):da(t,e.child,n,r)}function Eh(e,t,n,r,a){n=n.render;var o=t.ref;return ra(t,a),r=Kd(e,t,n,r,o,a),n=Xd(),e!==null&&!ft?(t.updateQueue=e.updateQueue,t.flags&=-2053,e.lanes&=~a,_n(e,t,a)):(ue&&n&&Md(t),t.flags|=1,rt(e,t,r,a),t.child)}function Sh(e,t,n,r,a){if(e===null){var o=n.type;return typeof o=="function"&&!ac(o)&&o.defaultProps===void 0&&n.compare===null&&n.defaultProps===void 0?(t.tag=15,t.type=o,Df(e,t,o,r,a)):(e=hi(n.type,null,r,t,t.mode,a),e.ref=t.ref,e.return=t,t.child=e)}if(o=e.child,!(e.lanes&a)){var i=o.memoizedProps;if(n=n.compare,n=n!==null?n:lo,n(i,r)&&e.ref===t.ref)return _n(e,t,a)}return t.flags|=1,e=Qn(o,r),e.ref=t.ref,e.return=t,t.child=e}function Df(e,t,n,r,a){if(e!==null){var o=e.memoizedProps;if(lo(o,r)&&e.ref===t.ref)if(ft=!1,t.pendingProps=r=o,(e.lanes&a)!==0)e.flags&131072&&(ft=!0);else return t.lanes=e.lanes,_n(e,t,a)}return Fl(e,t,n,r,a)}function $f(e,t,n){var r=t.pendingProps,a=r.children,o=e!==null?e.memoizedState:null;if(r.mode==="hidden")if(!(t.mode&1))t.memoizedState={baseLanes:0,cachePool:null,transitions:null},le(qr,St),St|=n;else{if(!(n&1073741824))return e=o!==null?o.baseLanes|n:n,t.lanes=t.childLanes=1073741824,t.memoizedState={baseLanes:e,cachePool:null,transitions:null},t.updateQueue=null,le(qr,St),St|=e,null;t.memoizedState={baseLanes:0,cachePool:null,transitions:null},r=o!==null?o.baseLanes:n,le(qr,St),St|=r}else o!==null?(r=o.baseLanes|n,t.memoizedState=null):r=n,le(qr,St),St|=r;return rt(e,t,a,n),t.child}function zf(e,t){var n=t.ref;(e===null&&n!==null||e!==null&&e.ref!==n)&&(t.flags|=512,t.flags|=2097152)}function Fl(e,t,n,r,a){var o=gt(n)?mr:Qe.current;return o=sa(t,o),ra(t,a),n=Kd(e,t,n,r,o,a),r=Xd(),e!==null&&!ft?(t.updateQueue=e.updateQueue,t.flags&=-2053,e.lanes&=~a,_n(e,t,a)):(ue&&r&&Md(t),t.flags|=1,rt(e,t,n,a),t.child)}function Th(e,t,n,r,a){if(gt(n)){var o=!0;Ri(t)}else o=!1;if(ra(t,a),t.stateNode===null)li(e,t),Pf(t,n,r),$l(t,n,r,a),r=!0;else if(e===null){var i=t.stateNode,l=t.memoizedProps;i.props=l;var d=i.context,u=n.contextType;typeof u=="object"&&u!==null?u=Wt(u):(u=gt(n)?mr:Qe.current,u=sa(t,u));var g=n.getDerivedStateFromProps,x=typeof g=="function"||typeof i.getSnapshotBeforeUpdate=="function";x||typeof i.UNSAFE_componentWillReceiveProps!="function"&&typeof i.componentWillReceiveProps!="function"||(l!==r||d!==u)&&wh(t,i,r,u),$n=!1;var w=t.memoizedState;i.state=w,Oi(t,r,i,a),d=t.memoizedState,l!==r||w!==d||mt.current||$n?(typeof g=="function"&&(Dl(t,n,g,r),d=t.memoizedState),(l=$n||xh(t,n,l,r,w,d,u))?(x||typeof i.UNSAFE_componentWillMount!="function"&&typeof i.componentWillMount!="function"||(typeof i.componentWillMount=="function"&&i.componentWillMount(),typeof i.UNSAFE_componentWillMount=="function"&&i.UNSAFE_componentWillMount()),typeof i.componentDidMount=="function"&&(t.flags|=4194308)):(typeof i.componentDidMount=="function"&&(t.flags|=4194308),t.memoizedProps=r,t.memoizedState=d),i.props=r,i.state=d,i.context=u,r=l):(typeof i.componentDidMount=="function"&&(t.flags|=4194308),r=!1)}else{i=t.stateNode,uf(e,t),l=t.memoizedProps,u=t.type===t.elementType?l:Xt(t.type,l),i.props=u,x=t.pendingProps,w=i.context,d=n.contextType,typeof d=="object"&&d!==null?d=Wt(d):(d=gt(n)?mr:Qe.current,d=sa(t,d));var E=n.getDerivedStateFromProps;(g=typeof E=="function"||typeof i.getSnapshotBeforeUpdate=="function")||typeof i.UNSAFE_componentWillReceiveProps!="function"&&typeof i.componentWillReceiveProps!="function"||(l!==x||w!==d)&&wh(t,i,r,d),$n=!1,w=t.memoizedState,i.state=w,Oi(t,r,i,a);var R=t.memoizedState;l!==x||w!==R||mt.current||$n?(typeof E=="function"&&(Dl(t,n,E,r),R=t.memoizedState),(u=$n||xh(t,n,u,r,w,R,d)||!1)?(g||typeof i.UNSAFE_componentWillUpdate!="function"&&typeof i.componentWillUpdate!="function"||(typeof i.componentWillUpdate=="function"&&i.componentWillUpdate(r,R,d),typeof i.UNSAFE_componentWillUpdate=="function"&&i.UNSAFE_componentWillUpdate(r,R,d)),typeof i.componentDidUpdate=="function"&&(t.flags|=4),typeof i.getSnapshotBeforeUpdate=="function"&&(t.flags|=1024)):(typeof i.componentDidUpdate!="function"||l===e.memoizedProps&&w===e.memoizedState||(t.flags|=4),typeof i.getSnapshotBeforeUpdate!="function"||l===e.memoizedProps&&w===e.memoizedState||(t.flags|=1024),t.memoizedProps=r,t.memoizedState=R),i.props=r,i.state=R,i.context=d,r=u):(typeof i.componentDidUpdate!="function"||l===e.memoizedProps&&w===e.memoizedState||(t.flags|=4),typeof i.getSnapshotBeforeUpdate!="function"||l===e.memoizedProps&&w===e.memoizedState||(t.flags|=1024),r=!1)}return Hl(e,t,n,r,o,a)}function Hl(e,t,n,r,a,o){zf(e,t);var i=(t.flags&128)!==0;if(!r&&!i)return a&&ch(t,n,!1),_n(e,t,o);r=t.stateNode,cv.current=t;var l=i&&typeof n.getDerivedStateFromError!="function"?null:r.render();return t.flags|=1,e!==null&&i?(t.child=da(t,e.child,null,o),t.child=da(t,null,l,o)):rt(e,t,l,o),t.memoizedState=r.state,a&&ch(t,n,!0),t.child}function Ff(e){var t=e.stateNode;t.pendingContext?dh(e,t.pendingContext,t.pendingContext!==t.context):t.context&&dh(e,t.context,!1),Wd(e,t.containerInfo)}function Ch(e,t,n,r,a){return la(),$d(a),t.flags|=256,rt(e,t,n,r),t.child}var jl={dehydrated:null,treeContext:null,retryLane:0};function Bl(e){return{baseLanes:e,cachePool:null,transitions:null}}function Hf(e,t,n){var r=t.pendingProps,a=pe.current,o=!1,i=(t.flags&128)!==0,l;if((l=i)||(l=e!==null&&e.memoizedState===null?!1:(a&2)!==0),l?(o=!0,t.flags&=-129):(e===null||e.memoizedState!==null)&&(a|=1),le(pe,a&1),e===null)return Il(t),e=t.memoizedState,e!==null&&(e=e.dehydrated,e!==null)?(t.mode&1?e.data==="$!"?t.lanes=8:t.lanes=1073741824:t.lanes=1,null):(i=r.children,e=r.fallback,o?(r=t.mode,o=t.child,i={mode:"hidden",children:i},!(r&1)&&o!==null?(o.childLanes=0,o.pendingProps=i):o=ns(i,r,0,null),e=pr(e,r,n,null),o.return=t,e.return=t,o.sibling=e,t.child=o,t.child.memoizedState=Bl(n),t.memoizedState=jl,e):qd(t,i));if(a=e.memoizedState,a!==null&&(l=a.dehydrated,l!==null))return hv(e,t,i,r,l,a,n);if(o){o=r.fallback,i=t.mode,a=e.child,l=a.sibling;var d={mode:"hidden",children:r.children};return!(i&1)&&t.child!==a?(r=t.child,r.childLanes=0,r.pendingProps=d,t.deletions=null):(r=Qn(a,d),r.subtreeFlags=a.subtreeFlags&14680064),l!==null?o=Qn(l,o):(o=pr(o,i,n,null),o.flags|=2),o.return=t,r.return=t,r.sibling=o,t.child=r,r=o,o=t.child,i=e.child.memoizedState,i=i===null?Bl(n):{baseLanes:i.baseLanes|n,cachePool:null,transitions:i.transitions},o.memoizedState=i,o.childLanes=e.childLanes&~n,t.memoizedState=jl,r}return o=e.child,e=o.sibling,r=Qn(o,{mode:"visible",children:r.children}),!(t.mode&1)&&(r.lanes=n),r.return=t,r.sibling=null,e!==null&&(n=t.deletions,n===null?(t.deletions=[e],t.flags|=16):n.push(e)),t.child=r,t.memoizedState=null,r}function qd(e,t){return t=ns({mode:"visible",children:t},e.mode,0,null),t.return=e,e.child=t}function jo(e,t,n,r){return r!==null&&$d(r),da(t,e.child,null,n),e=qd(t,t.pendingProps.children),e.flags|=2,t.memoizedState=null,e}function hv(e,t,n,r,a,o,i){if(n)return t.flags&256?(t.flags&=-257,r=Ds(Error(N(422))),jo(e,t,i,r)):t.memoizedState!==null?(t.child=e.child,t.flags|=128,null):(o=r.fallback,a=t.mode,r=ns({mode:"visible",children:r.children},a,0,null),o=pr(o,a,i,null),o.flags|=2,r.return=t,o.return=t,r.sibling=o,t.child=r,t.mode&1&&da(t,e.child,null,i),t.child.memoizedState=Bl(i),t.memoizedState=jl,o);if(!(t.mode&1))return jo(e,t,i,null);if(a.data==="$!"){if(r=a.nextSibling&&a.nextSibling.dataset,r)var l=r.dgst;return r=l,o=Error(N(419)),r=Ds(o,r,void 0),jo(e,t,i,r)}if(l=(i&e.childLanes)!==0,ft||l){if(r=Fe,r!==null){switch(i&-i){case 4:a=2;break;case 16:a=8;break;case 64:case 128:case 256:case 512:case 1024:case 2048:case 4096:case 8192:case 16384:case 32768:case 65536:case 131072:case 262144:case 524288:case 1048576:case 2097152:case 4194304:case 8388608:case 16777216:case 33554432:case 67108864:a=32;break;case 536870912:a=268435456;break;default:a=0}a=a&(r.suspendedLanes|i)?0:a,a!==0&&a!==o.retryLane&&(o.retryLane=a,Rn(e,a),en(r,e,a,-1))}return rc(),r=Ds(Error(N(421))),jo(e,t,i,r)}return a.data==="$?"?(t.flags|=128,t.child=e.child,t=Sv.bind(null,e),a._reactRetry=t,null):(e=o.treeContext,Rt=Gn(a.nextSibling),_t=t,ue=!0,Qt=null,e!==null&&(Dt[$t++]=kn,Dt[$t++]=En,Dt[$t++]=gr,kn=e.id,En=e.overflow,gr=t),t=qd(t,r.children),t.flags|=4096,t)}function Rh(e,t,n){e.lanes|=t;var r=e.alternate;r!==null&&(r.lanes|=t),Ml(e.return,t,n)}function $s(e,t,n,r,a){var o=e.memoizedState;o===null?e.memoizedState={isBackwards:t,rendering:null,renderingStartTime:0,last:r,tail:n,tailMode:a}:(o.isBackwards=t,o.rendering=null,o.renderingStartTime=0,o.last=r,o.tail=n,o.tailMode=a)}function jf(e,t,n){var r=t.pendingProps,a=r.revealOrder,o=r.tail;if(rt(e,t,r.children,n),r=pe.current,r&2)r=r&1|2,t.flags|=128;else{if(e!==null&&e.flags&128)e:for(e=t.child;e!==null;){if(e.tag===13)e.memoizedState!==null&&Rh(e,n,t);else if(e.tag===19)Rh(e,n,t);else if(e.child!==null){e.child.return=e,e=e.child;continue}if(e===t)break e;for(;e.sibling===null;){if(e.return===null||e.return===t)break e;e=e.return}e.sibling.return=e.return,e=e.sibling}r&=1}if(le(pe,r),!(t.mode&1))t.memoizedState=null;else switch(a){case"forwards":for(n=t.child,a=null;n!==null;)e=n.alternate,e!==null&&Pi(e)===null&&(a=n),n=n.sibling;n=a,n===null?(a=t.child,t.child=null):(a=n.sibling,n.sibling=null),$s(t,!1,a,n,o);break;case"backwards":for(n=null,a=t.child,t.child=null;a!==null;){if(e=a.alternate,e!==null&&Pi(e)===null){t.child=a;break}e=a.sibling,a.sibling=n,n=a,a=e}$s(t,!0,n,null,o);break;case"together":$s(t,!1,null,null,void 0);break;default:t.memoizedState=null}return t.child}function li(e,t){!(t.mode&1)&&e!==null&&(e.alternate=null,t.alternate=null,t.flags|=2)}function _n(e,t,n){if(e!==null&&(t.dependencies=e.dependencies),xr|=t.lanes,!(n&t.childLanes))return null;if(e!==null&&t.child!==e.child)throw Error(N(153));if(t.child!==null){for(e=t.child,n=Qn(e,e.pendingProps),t.child=n,n.return=t;e.sibling!==null;)e=e.sibling,n=n.sibling=Qn(e,e.pendingProps),n.return=t;n.sibling=null}return t.child}function uv(e,t,n){switch(t.tag){case 3:Ff(t),la();break;case 5:pf(t);break;case 1:gt(t.type)&&Ri(t);break;case 4:Wd(t,t.stateNode.containerInfo);break;case 10:var r=t.type._context,a=t.memoizedProps.value;le(Ai,r._currentValue),r._currentValue=a;break;case 13:if(r=t.memoizedState,r!==null)return r.dehydrated!==null?(le(pe,pe.current&1),t.flags|=128,null):n&t.child.childLanes?Hf(e,t,n):(le(pe,pe.current&1),e=_n(e,t,n),e!==null?e.sibling:null);le(pe,pe.current&1);break;case 19:if(r=(n&t.childLanes)!==0,e.flags&128){if(r)return jf(e,t,n);t.flags|=128}if(a=t.memoizedState,a!==null&&(a.rendering=null,a.tail=null,a.lastEffect=null),le(pe,pe.current),r)break;return null;case 22:case 23:return t.lanes=0,$f(e,t,n)}return _n(e,t,n)}var Bf,Wl,Wf,Uf;Bf=function(e,t){for(var n=t.child;n!==null;){if(n.tag===5||n.tag===6)e.appendChild(n.stateNode);else if(n.tag!==4&&n.child!==null){n.child.return=n,n=n.child;continue}if(n===t)break;for(;n.sibling===null;){if(n.return===null||n.return===t)return;n=n.return}n.sibling.return=n.return,n=n.sibling}};Wl=function(){};Wf=function(e,t,n,r){var a=e.memoizedProps;if(a!==r){e=t.stateNode,hr(un.current);var o=null;switch(n){case"input":a=hl(e,a),r=hl(e,r),o=[];break;case"select":a=me({},a,{value:void 0}),r=me({},r,{value:void 0}),o=[];break;case"textarea":a=fl(e,a),r=fl(e,r),o=[];break;default:typeof a.onClick!="function"&&typeof r.onClick=="function"&&(e.onclick=Ti)}gl(n,r);var i;n=null;for(u in a)if(!r.hasOwnProperty(u)&&a.hasOwnProperty(u)&&a[u]!=null)if(u==="style"){var l=a[u];for(i in l)l.hasOwnProperty(i)&&(n||(n={}),n[i]="")}else u!=="dangerouslySetInnerHTML"&&u!=="children"&&u!=="suppressContentEditableWarning"&&u!=="suppressHydrationWarning"&&u!=="autoFocus"&&(to.hasOwnProperty(u)?o||(o=[]):(o=o||[]).push(u,null));for(u in r){var d=r[u];if(l=a!=null?a[u]:void 0,r.hasOwnProperty(u)&&d!==l&&(d!=null||l!=null))if(u==="style")if(l){for(i in l)!l.hasOwnProperty(i)||d&&d.hasOwnProperty(i)||(n||(n={}),n[i]="");for(i in d)d.hasOwnProperty(i)&&l[i]!==d[i]&&(n||(n={}),n[i]=d[i])}else n||(o||(o=[]),o.push(u,n)),n=d;else u==="dangerouslySetInnerHTML"?(d=d?d.__html:void 0,l=l?l.__html:void 0,d!=null&&l!==d&&(o=o||[]).push(u,d)):u==="children"?typeof d!="string"&&typeof d!="number"||(o=o||[]).push(u,""+d):u!=="suppressContentEditableWarning"&&u!=="suppressHydrationWarning"&&(to.hasOwnProperty(u)?(d!=null&&u==="onScroll"&&de("scroll",e),o||l===d||(o=[])):(o=o||[]).push(u,d))}n&&(o=o||[]).push("style",n);var u=o;(t.updateQueue=u)&&(t.flags|=4)}};Uf=function(e,t,n,r){n!==r&&(t.flags|=4)};function Ea(e,t){if(!ue)switch(e.tailMode){case"hidden":t=e.tail;for(var n=null;t!==null;)t.alternate!==null&&(n=t),t=t.sibling;n===null?e.tail=null:n.sibling=null;break;case"collapsed":n=e.tail;for(var r=null;n!==null;)n.alternate!==null&&(r=n),n=n.sibling;r===null?t||e.tail===null?e.tail=null:e.tail.sibling=null:r.sibling=null}}function Xe(e){var t=e.alternate!==null&&e.alternate.child===e.child,n=0,r=0;if(t)for(var a=e.child;a!==null;)n|=a.lanes|a.childLanes,r|=a.subtreeFlags&14680064,r|=a.flags&14680064,a.return=e,a=a.sibling;else for(a=e.child;a!==null;)n|=a.lanes|a.childLanes,r|=a.subtreeFlags,r|=a.flags,a.return=e,a=a.sibling;return e.subtreeFlags|=r,e.childLanes=n,t}function pv(e,t,n){var r=t.pendingProps;switch(Dd(t),t.tag){case 2:case 16:case 15:case 0:case 11:case 7:case 8:case 12:case 9:case 14:return Xe(t),null;case 1:return gt(t.type)&&Ci(),Xe(t),null;case 3:return r=t.stateNode,ca(),ce(mt),ce(Qe),Vd(),r.pendingContext&&(r.context=r.pendingContext,r.pendingContext=null),(e===null||e.child===null)&&(Fo(t)?t.flags|=4:e===null||e.memoizedState.isDehydrated&&!(t.flags&256)||(t.flags|=1024,Qt!==null&&(ql(Qt),Qt=null))),Wl(e,t),Xe(t),null;case 5:Ud(t);var a=hr(fo.current);if(n=t.type,e!==null&&t.stateNode!=null)Wf(e,t,n,r,a),e.ref!==t.ref&&(t.flags|=512,t.flags|=2097152);else{if(!r){if(t.stateNode===null)throw Error(N(166));return Xe(t),null}if(e=hr(un.current),Fo(t)){r=t.stateNode,n=t.type;var o=t.memoizedProps;switch(r[cn]=t,r[uo]=o,e=(t.mode&1)!==0,n){case"dialog":de("cancel",r),de("close",r);break;case"iframe":case"object":case"embed":de("load",r);break;case"video":case"audio":for(a=0;a<Da.length;a++)de(Da[a],r);break;case"source":de("error",r);break;case"img":case"image":case"link":de("error",r),de("load",r);break;case"details":de("toggle",r);break;case"input":Dc(r,o),de("invalid",r);break;case"select":r._wrapperState={wasMultiple:!!o.multiple},de("invalid",r);break;case"textarea":zc(r,o),de("invalid",r)}gl(n,o),a=null;for(var i in o)if(o.hasOwnProperty(i)){var l=o[i];i==="children"?typeof l=="string"?r.textContent!==l&&(o.suppressHydrationWarning!==!0&&zo(r.textContent,l,e),a=["children",l]):typeof l=="number"&&r.textContent!==""+l&&(o.suppressHydrationWarning!==!0&&zo(r.textContent,l,e),a=["children",""+l]):to.hasOwnProperty(i)&&l!=null&&i==="onScroll"&&de("scroll",r)}switch(n){case"input":Ao(r),$c(r,o,!0);break;case"textarea":Ao(r),Fc(r);break;case"select":case"option":break;default:typeof o.onClick=="function"&&(r.onclick=Ti)}r=a,t.updateQueue=r,r!==null&&(t.flags|=4)}else{i=a.nodeType===9?a:a.ownerDocument,e==="http://www.w3.org/1999/xhtml"&&(e=vp(n)),e==="http://www.w3.org/1999/xhtml"?n==="script"?(e=i.createElement("div"),e.innerHTML="<script><\/script>",e=e.removeChild(e.firstChild)):typeof r.is=="string"?e=i.createElement(n,{is:r.is}):(e=i.createElement(n),n==="select"&&(i=e,r.multiple?i.multiple=!0:r.size&&(i.size=r.size))):e=i.createElementNS(e,n),e[cn]=t,e[uo]=r,Bf(e,t,!1,!1),t.stateNode=e;e:{switch(i=vl(n,r),n){case"dialog":de("cancel",e),de("close",e),a=r;break;case"iframe":case"object":case"embed":de("load",e),a=r;break;case"video":case"audio":for(a=0;a<Da.length;a++)de(Da[a],e);a=r;break;case"source":de("error",e),a=r;break;case"img":case"image":case"link":de("error",e),de("load",e),a=r;break;case"details":de("toggle",e),a=r;break;case"input":Dc(e,r),a=hl(e,r),de("invalid",e);break;case"option":a=r;break;case"select":e._wrapperState={wasMultiple:!!r.multiple},a=me({},r,{value:void 0}),de("invalid",e);break;case"textarea":zc(e,r),a=fl(e,r),de("invalid",e);break;default:a=r}gl(n,a),l=a;for(o in l)if(l.hasOwnProperty(o)){var d=l[o];o==="style"?yp(e,d):o==="dangerouslySetInnerHTML"?(d=d?d.__html:void 0,d!=null&&xp(e,d)):o==="children"?typeof d=="string"?(n!=="textarea"||d!=="")&&no(e,d):typeof d=="number"&&no(e,""+d):o!=="suppressContentEditableWarning"&&o!=="suppressHydrationWarning"&&o!=="autoFocus"&&(to.hasOwnProperty(o)?d!=null&&o==="onScroll"&&de("scroll",e):d!=null&&bd(e,o,d,i))}switch(n){case"input":Ao(e),$c(e,r,!1);break;case"textarea":Ao(e),Fc(e);break;case"option":r.value!=null&&e.setAttribute("value",""+qn(r.value));break;case"select":e.multiple=!!r.multiple,o=r.value,o!=null?Jr(e,!!r.multiple,o,!1):r.defaultValue!=null&&Jr(e,!!r.multiple,r.defaultValue,!0);break;default:typeof a.onClick=="function"&&(e.onclick=Ti)}switch(n){case"button":case"input":case"select":case"textarea":r=!!r.autoFocus;break e;case"img":r=!0;break e;default:r=!1}}r&&(t.flags|=4)}t.ref!==null&&(t.flags|=512,t.flags|=2097152)}return Xe(t),null;case 6:if(e&&t.stateNode!=null)Uf(e,t,e.memoizedProps,r);else{if(typeof r!="string"&&t.stateNode===null)throw Error(N(166));if(n=hr(fo.current),hr(un.current),Fo(t)){if(r=t.stateNode,n=t.memoizedProps,r[cn]=t,(o=r.nodeValue!==n)&&(e=_t,e!==null))switch(e.tag){case 3:zo(r.nodeValue,n,(e.mode&1)!==0);break;case 5:e.memoizedProps.suppressHydrationWarning!==!0&&zo(r.nodeValue,n,(e.mode&1)!==0)}o&&(t.flags|=4)}else r=(n.nodeType===9?n:n.ownerDocument).createTextNode(r),r[cn]=t,t.stateNode=r}return Xe(t),null;case 13:if(ce(pe),r=t.memoizedState,e===null||e.memoizedState!==null&&e.memoizedState.dehydrated!==null){if(ue&&Rt!==null&&t.mode&1&&!(t.flags&128))lf(),la(),t.flags|=98560,o=!1;else if(o=Fo(t),r!==null&&r.dehydrated!==null){if(e===null){if(!o)throw Error(N(318));if(o=t.memoizedState,o=o!==null?o.dehydrated:null,!o)throw Error(N(317));o[cn]=t}else la(),!(t.flags&128)&&(t.memoizedState=null),t.flags|=4;Xe(t),o=!1}else Qt!==null&&(ql(Qt),Qt=null),o=!0;if(!o)return t.flags&65536?t:null}return t.flags&128?(t.lanes=n,t):(r=r!==null,r!==(e!==null&&e.memoizedState!==null)&&r&&(t.child.flags|=8192,t.mode&1&&(e===null||pe.current&1?Ie===0&&(Ie=3):rc())),t.updateQueue!==null&&(t.flags|=4),Xe(t),null);case 4:return ca(),Wl(e,t),e===null&&co(t.stateNode.containerInfo),Xe(t),null;case 10:return Hd(t.type._context),Xe(t),null;case 17:return gt(t.type)&&Ci(),Xe(t),null;case 19:if(ce(pe),o=t.memoizedState,o===null)return Xe(t),null;if(r=(t.flags&128)!==0,i=o.rendering,i===null)if(r)Ea(o,!1);else{if(Ie!==0||e!==null&&e.flags&128)for(e=t.child;e!==null;){if(i=Pi(e),i!==null){for(t.flags|=128,Ea(o,!1),r=i.updateQueue,r!==null&&(t.updateQueue=r,t.flags|=4),t.subtreeFlags=0,r=n,n=t.child;n!==null;)o=n,e=r,o.flags&=14680066,i=o.alternate,i===null?(o.childLanes=0,o.lanes=e,o.child=null,o.subtreeFlags=0,o.memoizedProps=null,o.memoizedState=null,o.updateQueue=null,o.dependencies=null,o.stateNode=null):(o.childLanes=i.childLanes,o.lanes=i.lanes,o.child=i.child,o.subtreeFlags=0,o.deletions=null,o.memoizedProps=i.memoizedProps,o.memoizedState=i.memoizedState,o.updateQueue=i.updateQueue,o.type=i.type,e=i.dependencies,o.dependencies=e===null?null:{lanes:e.lanes,firstContext:e.firstContext}),n=n.sibling;return le(pe,pe.current&1|2),t.child}e=e.sibling}o.tail!==null&&Ee()>ua&&(t.flags|=128,r=!0,Ea(o,!1),t.lanes=4194304)}else{if(!r)if(e=Pi(i),e!==null){if(t.flags|=128,r=!0,n=e.updateQueue,n!==null&&(t.updateQueue=n,t.flags|=4),Ea(o,!0),o.tail===null&&o.tailMode==="hidden"&&!i.alternate&&!ue)return Xe(t),null}else 2*Ee()-o.renderingStartTime>ua&&n!==1073741824&&(t.flags|=128,r=!0,Ea(o,!1),t.lanes=4194304);o.isBackwards?(i.sibling=t.child,t.child=i):(n=o.last,n!==null?n.sibling=i:t.child=i,o.last=i)}return o.tail!==null?(t=o.tail,o.rendering=t,o.tail=t.sibling,o.renderingStartTime=Ee(),t.sibling=null,n=pe.current,le(pe,r?n&1|2:n&1),t):(Xe(t),null);case 22:case 23:return nc(),r=t.memoizedState!==null,e!==null&&e.memoizedState!==null!==r&&(t.flags|=8192),r&&t.mode&1?St&1073741824&&(Xe(t),t.subtreeFlags&6&&(t.flags|=8192)):Xe(t),null;case 24:return null;case 25:return null}throw Error(N(156,t.tag))}function fv(e,t){switch(Dd(t),t.tag){case 1:return gt(t.type)&&Ci(),e=t.flags,e&65536?(t.flags=e&-65537|128,t):null;case 3:return ca(),ce(mt),ce(Qe),Vd(),e=t.flags,e&65536&&!(e&128)?(t.flags=e&-65537|128,t):null;case 5:return Ud(t),null;case 13:if(ce(pe),e=t.memoizedState,e!==null&&e.dehydrated!==null){if(t.alternate===null)throw Error(N(340));la()}return e=t.flags,e&65536?(t.flags=e&-65537|128,t):null;case 19:return ce(pe),null;case 4:return ca(),null;case 10:return Hd(t.type._context),null;case 22:case 23:return nc(),null;case 24:return null;default:return null}}var Bo=!1,Ye=!1,mv=typeof WeakSet=="function"?WeakSet:Set,M=null;function Qr(e,t){var n=e.ref;if(n!==null)if(typeof n=="function")try{n(null)}catch(r){ye(e,t,r)}else n.current=null}function Ul(e,t,n){try{n()}catch(r){ye(e,t,r)}}var _h=!1;function gv(e,t){if(Rl=ki,e=Xp(),Id(e)){if("selectionStart"in e)var n={start:e.selectionStart,end:e.selectionEnd};else e:{n=(n=e.ownerDocument)&&n.defaultView||window;var r=n.getSelection&&n.getSelection();if(r&&r.rangeCount!==0){n=r.anchorNode;var a=r.anchorOffset,o=r.focusNode;r=r.focusOffset;try{n.nodeType,o.nodeType}catch{n=null;break e}var i=0,l=-1,d=-1,u=0,g=0,x=e,w=null;t:for(;;){for(var E;x!==n||a!==0&&x.nodeType!==3||(l=i+a),x!==o||r!==0&&x.nodeType!==3||(d=i+r),x.nodeType===3&&(i+=x.nodeValue.length),(E=x.firstChild)!==null;)w=x,x=E;for(;;){if(x===e)break t;if(w===n&&++u===a&&(l=i),w===o&&++g===r&&(d=i),(E=x.nextSibling)!==null)break;x=w,w=x.parentNode}x=E}n=l===-1||d===-1?null:{start:l,end:d}}else n=null}n=n||{start:0,end:0}}else n=null;for(_l={focusedElem:e,selectionRange:n},ki=!1,M=t;M!==null;)if(t=M,e=t.child,(t.subtreeFlags&1028)!==0&&e!==null)e.return=t,M=e;else for(;M!==null;){t=M;try{var R=t.alternate;if(t.flags&1024)switch(t.tag){case 0:case 11:case 15:break;case 1:if(R!==null){var C=R.memoizedProps,D=R.memoizedState,h=t.stateNode,p=h.getSnapshotBeforeUpdate(t.elementType===t.type?C:Xt(t.type,C),D);h.__reactInternalSnapshotBeforeUpdate=p}break;case 3:var f=t.stateNode.containerInfo;f.nodeType===1?f.textContent="":f.nodeType===9&&f.documentElement&&f.removeChild(f.documentElement);break;case 5:case 6:case 4:case 17:break;default:throw Error(N(163))}}catch(m){ye(t,t.return,m)}if(e=t.sibling,e!==null){e.return=t.return,M=e;break}M=t.return}return R=_h,_h=!1,R}function Xa(e,t,n){var r=t.updateQueue;if(r=r!==null?r.lastEffect:null,r!==null){var a=r=r.next;do{if((a.tag&e)===e){var o=a.destroy;a.destroy=void 0,o!==void 0&&Ul(t,n,o)}a=a.next}while(a!==r)}}function es(e,t){if(t=t.updateQueue,t=t!==null?t.lastEffect:null,t!==null){var n=t=t.next;do{if((n.tag&e)===e){var r=n.create;n.destroy=r()}n=n.next}while(n!==t)}}function Vl(e){var t=e.ref;if(t!==null){var n=e.stateNode;switch(e.tag){case 5:e=n;break;default:e=n}typeof t=="function"?t(e):t.current=e}}function Vf(e){var t=e.alternate;t!==null&&(e.alternate=null,Vf(t)),e.child=null,e.deletions=null,e.sibling=null,e.tag===5&&(t=e.stateNode,t!==null&&(delete t[cn],delete t[uo],delete t[Ll],delete t[Zg],delete t[Jg])),e.stateNode=null,e.return=null,e.dependencies=null,e.memoizedProps=null,e.memoizedState=null,e.pendingProps=null,e.stateNode=null,e.updateQueue=null}function Gf(e){return e.tag===5||e.tag===3||e.tag===4}function Nh(e){e:for(;;){for(;e.sibling===null;){if(e.return===null||Gf(e.return))return null;e=e.return}for(e.sibling.return=e.return,e=e.sibling;e.tag!==5&&e.tag!==6&&e.tag!==18;){if(e.flags&2||e.child===null||e.tag===4)continue e;e.child.return=e,e=e.child}if(!(e.flags&2))return e.stateNode}}function Gl(e,t,n){var r=e.tag;if(r===5||r===6)e=e.stateNode,t?n.nodeType===8?n.parentNode.insertBefore(e,t):n.insertBefore(e,t):(n.nodeType===8?(t=n.parentNode,t.insertBefore(e,n)):(t=n,t.appendChild(e)),n=n._reactRootContainer,n!=null||t.onclick!==null||(t.onclick=Ti));else if(r!==4&&(e=e.child,e!==null))for(Gl(e,t,n),e=e.sibling;e!==null;)Gl(e,t,n),e=e.sibling}function Kl(e,t,n){var r=e.tag;if(r===5||r===6)e=e.stateNode,t?n.insertBefore(e,t):n.appendChild(e);else if(r!==4&&(e=e.child,e!==null))for(Kl(e,t,n),e=e.sibling;e!==null;)Kl(e,t,n),e=e.sibling}var je=null,Yt=!1;function Pn(e,t,n){for(n=n.child;n!==null;)Kf(e,t,n),n=n.sibling}function Kf(e,t,n){if(hn&&typeof hn.onCommitFiberUnmount=="function")try{hn.onCommitFiberUnmount(Gi,n)}catch{}switch(n.tag){case 5:Ye||Qr(n,t);case 6:var r=je,a=Yt;je=null,Pn(e,t,n),je=r,Yt=a,je!==null&&(Yt?(e=je,n=n.stateNode,e.nodeType===8?e.parentNode.removeChild(n):e.removeChild(n)):je.removeChild(n.stateNode));break;case 18:je!==null&&(Yt?(e=je,n=n.stateNode,e.nodeType===8?As(e.parentNode,n):e.nodeType===1&&As(e,n),io(e)):As(je,n.stateNode));break;case 4:r=je,a=Yt,je=n.stateNode.containerInfo,Yt=!0,Pn(e,t,n),je=r,Yt=a;break;case 0:case 11:case 14:case 15:if(!Ye&&(r=n.updateQueue,r!==null&&(r=r.lastEffect,r!==null))){a=r=r.next;do{var o=a,i=o.destroy;o=o.tag,i!==void 0&&(o&2||o&4)&&Ul(n,t,i),a=a.next}while(a!==r)}Pn(e,t,n);break;case 1:if(!Ye&&(Qr(n,t),r=n.stateNode,typeof r.componentWillUnmount=="function"))try{r.props=n.memoizedProps,r.state=n.memoizedState,r.componentWillUnmount()}catch(l){ye(n,t,l)}Pn(e,t,n);break;case 21:Pn(e,t,n);break;case 22:n.mode&1?(Ye=(r=Ye)||n.memoizedState!==null,Pn(e,t,n),Ye=r):Pn(e,t,n);break;default:Pn(e,t,n)}}function Ah(e){var t=e.updateQueue;if(t!==null){e.updateQueue=null;var n=e.stateNode;n===null&&(n=e.stateNode=new mv),t.forEach(function(r){var a=Tv.bind(null,e,r);n.has(r)||(n.add(r),r.then(a,a))})}}function Kt(e,t){var n=t.deletions;if(n!==null)for(var r=0;r<n.length;r++){var a=n[r];try{var o=e,i=t,l=i;e:for(;l!==null;){switch(l.tag){case 5:je=l.stateNode,Yt=!1;break e;case 3:je=l.stateNode.containerInfo,Yt=!0;break e;case 4:je=l.stateNode.containerInfo,Yt=!0;break e}l=l.return}if(je===null)throw Error(N(160));Kf(o,i,a),je=null,Yt=!1;var d=a.alternate;d!==null&&(d.return=null),a.return=null}catch(u){ye(a,t,u)}}if(t.subtreeFlags&12854)for(t=t.child;t!==null;)Xf(t,e),t=t.sibling}function Xf(e,t){var n=e.alternate,r=e.flags;switch(e.tag){case 0:case 11:case 14:case 15:if(Kt(t,e),sn(e),r&4){try{Xa(3,e,e.return),es(3,e)}catch(C){ye(e,e.return,C)}try{Xa(5,e,e.return)}catch(C){ye(e,e.return,C)}}break;case 1:Kt(t,e),sn(e),r&512&&n!==null&&Qr(n,n.return);break;case 5:if(Kt(t,e),sn(e),r&512&&n!==null&&Qr(n,n.return),e.flags&32){var a=e.stateNode;try{no(a,"")}catch(C){ye(e,e.return,C)}}if(r&4&&(a=e.stateNode,a!=null)){var o=e.memoizedProps,i=n!==null?n.memoizedProps:o,l=e.type,d=e.updateQueue;if(e.updateQueue=null,d!==null)try{l==="input"&&o.type==="radio"&&o.name!=null&&mp(a,o),vl(l,i);var u=vl(l,o);for(i=0;i<d.length;i+=2){var g=d[i],x=d[i+1];g==="style"?yp(a,x):g==="dangerouslySetInnerHTML"?xp(a,x):g==="children"?no(a,x):bd(a,g,x,u)}switch(l){case"input":ul(a,o);break;case"textarea":gp(a,o);break;case"select":var w=a._wrapperState.wasMultiple;a._wrapperState.wasMultiple=!!o.multiple;var E=o.value;E!=null?Jr(a,!!o.multiple,E,!1):w!==!!o.multiple&&(o.defaultValue!=null?Jr(a,!!o.multiple,o.defaultValue,!0):Jr(a,!!o.multiple,o.multiple?[]:"",!1))}a[uo]=o}catch(C){ye(e,e.return,C)}}break;case 6:if(Kt(t,e),sn(e),r&4){if(e.stateNode===null)throw Error(N(162));a=e.stateNode,o=e.memoizedProps;try{a.nodeValue=o}catch(C){ye(e,e.return,C)}}break;case 3:if(Kt(t,e),sn(e),r&4&&n!==null&&n.memoizedState.isDehydrated)try{io(t.containerInfo)}catch(C){ye(e,e.return,C)}break;case 4:Kt(t,e),sn(e);break;case 13:Kt(t,e),sn(e),a=e.child,a.flags&8192&&(o=a.memoizedState!==null,a.stateNode.isHidden=o,!o||a.alternate!==null&&a.alternate.memoizedState!==null||(ec=Ee())),r&4&&Ah(e);break;case 22:if(g=n!==null&&n.memoizedState!==null,e.mode&1?(Ye=(u=Ye)||g,Kt(t,e),Ye=u):Kt(t,e),sn(e),r&8192){if(u=e.memoizedState!==null,(e.stateNode.isHidden=u)&&!g&&e.mode&1)for(M=e,g=e.child;g!==null;){for(x=M=g;M!==null;){switch(w=M,E=w.child,w.tag){case 0:case 11:case 14:case 15:Xa(4,w,w.return);break;case 1:Qr(w,w.return);var R=w.stateNode;if(typeof R.componentWillUnmount=="function"){r=w,n=w.return;try{t=r,R.props=t.memoizedProps,R.state=t.memoizedState,R.componentWillUnmount()}catch(C){ye(r,n,C)}}break;case 5:Qr(w,w.return);break;case 22:if(w.memoizedState!==null){Oh(x);continue}}E!==null?(E.return=w,M=E):Oh(x)}g=g.sibling}e:for(g=null,x=e;;){if(x.tag===5){if(g===null){g=x;try{a=x.stateNode,u?(o=a.style,typeof o.setProperty=="function"?o.setProperty("display","none","important"):o.display="none"):(l=x.stateNode,d=x.memoizedProps.style,i=d!=null&&d.hasOwnProperty("display")?d.display:null,l.style.display=wp("display",i))}catch(C){ye(e,e.return,C)}}}else if(x.tag===6){if(g===null)try{x.stateNode.nodeValue=u?"":x.memoizedProps}catch(C){ye(e,e.return,C)}}else if((x.tag!==22&&x.tag!==23||x.memoizedState===null||x===e)&&x.child!==null){x.child.return=x,x=x.child;continue}if(x===e)break e;for(;x.sibling===null;){if(x.return===null||x.return===e)break e;g===x&&(g=null),x=x.return}g===x&&(g=null),x.sibling.return=x.return,x=x.sibling}}break;case 19:Kt(t,e),sn(e),r&4&&Ah(e);break;case 21:break;default:Kt(t,e),sn(e)}}function sn(e){var t=e.flags;if(t&2){try{e:{for(var n=e.return;n!==null;){if(Gf(n)){var r=n;break e}n=n.return}throw Error(N(160))}switch(r.tag){case 5:var a=r.stateNode;r.flags&32&&(no(a,""),r.flags&=-33);var o=Nh(e);Kl(e,o,a);break;case 3:case 4:var i=r.stateNode.containerInfo,l=Nh(e);Gl(e,l,i);break;default:throw Error(N(161))}}catch(d){ye(e,e.return,d)}e.flags&=-3}t&4096&&(e.flags&=-4097)}function vv(e,t,n){M=e,Yf(e)}function Yf(e,t,n){for(var r=(e.mode&1)!==0;M!==null;){var a=M,o=a.child;if(a.tag===22&&r){var i=a.memoizedState!==null||Bo;if(!i){var l=a.alternate,d=l!==null&&l.memoizedState!==null||Ye;l=Bo;var u=Ye;if(Bo=i,(Ye=d)&&!u)for(M=a;M!==null;)i=M,d=i.child,i.tag===22&&i.memoizedState!==null?Ph(a):d!==null?(d.return=i,M=d):Ph(a);for(;o!==null;)M=o,Yf(o),o=o.sibling;M=a,Bo=l,Ye=u}Lh(e)}else a.subtreeFlags&8772&&o!==null?(o.return=a,M=o):Lh(e)}}function Lh(e){for(;M!==null;){var t=M;if(t.flags&8772){var n=t.alternate;try{if(t.flags&8772)switch(t.tag){case 0:case 11:case 15:Ye||es(5,t);break;case 1:var r=t.stateNode;if(t.flags&4&&!Ye)if(n===null)r.componentDidMount();else{var a=t.elementType===t.type?n.memoizedProps:Xt(t.type,n.memoizedProps);r.componentDidUpdate(a,n.memoizedState,r.__reactInternalSnapshotBeforeUpdate)}var o=t.updateQueue;o!==null&&mh(t,o,r);break;case 3:var i=t.updateQueue;if(i!==null){if(n=null,t.child!==null)switch(t.child.tag){case 5:n=t.child.stateNode;break;case 1:n=t.child.stateNode}mh(t,i,n)}break;case 5:var l=t.stateNode;if(n===null&&t.flags&4){n=l;var d=t.memoizedProps;switch(t.type){case"button":case"input":case"select":case"textarea":d.autoFocus&&n.focus();break;case"img":d.src&&(n.src=d.src)}}break;case 6:break;case 4:break;case 12:break;case 13:if(t.memoizedState===null){var u=t.alternate;if(u!==null){var g=u.memoizedState;if(g!==null){var x=g.dehydrated;x!==null&&io(x)}}}break;case 19:case 17:case 21:case 22:case 23:case 25:break;default:throw Error(N(163))}Ye||t.flags&512&&Vl(t)}catch(w){ye(t,t.return,w)}}if(t===e){M=null;break}if(n=t.sibling,n!==null){n.return=t.return,M=n;break}M=t.return}}function Oh(e){for(;M!==null;){var t=M;if(t===e){M=null;break}var n=t.sibling;if(n!==null){n.return=t.return,M=n;break}M=t.return}}function Ph(e){for(;M!==null;){var t=M;try{switch(t.tag){case 0:case 11:case 15:var n=t.return;try{es(4,t)}catch(d){ye(t,n,d)}break;case 1:var r=t.stateNode;if(typeof r.componentDidMount=="function"){var a=t.return;try{r.componentDidMount()}catch(d){ye(t,a,d)}}var o=t.return;try{Vl(t)}catch(d){ye(t,o,d)}break;case 5:var i=t.return;try{Vl(t)}catch(d){ye(t,i,d)}}}catch(d){ye(t,t.return,d)}if(t===e){M=null;break}var l=t.sibling;if(l!==null){l.return=t.return,M=l;break}M=t.return}}var xv=Math.ceil,Di=An.ReactCurrentDispatcher,Zd=An.ReactCurrentOwner,Bt=An.ReactCurrentBatchConfig,ne=0,Fe=null,Ae=null,Be=0,St=0,qr=tr(0),Ie=0,xo=null,xr=0,ts=0,Jd=0,Ya=null,pt=null,ec=0,ua=1/0,xn=null,$i=!1,Xl=null,Xn=null,Wo=!1,Bn=null,zi=0,Qa=0,Yl=null,di=-1,ci=0;function at(){return ne&6?Ee():di!==-1?di:di=Ee()}function Yn(e){return e.mode&1?ne&2&&Be!==0?Be&-Be:tv.transition!==null?(ci===0&&(ci=Op()),ci):(e=ae,e!==0||(e=window.event,e=e===void 0?16:Fp(e.type)),e):1}function en(e,t,n,r){if(50<Qa)throw Qa=0,Yl=null,Error(N(185));ko(e,n,r),(!(ne&2)||e!==Fe)&&(e===Fe&&(!(ne&2)&&(ts|=n),Ie===4&&Hn(e,Be)),vt(e,r),n===1&&ne===0&&!(t.mode&1)&&(ua=Ee()+500,qi&&nr()))}function vt(e,t){var n=e.callbackNode;tg(e,t);var r=bi(e,e===Fe?Be:0);if(r===0)n!==null&&Bc(n),e.callbackNode=null,e.callbackPriority=0;else if(t=r&-r,e.callbackPriority!==t){if(n!=null&&Bc(n),t===1)e.tag===0?ev(Ih.bind(null,e)):af(Ih.bind(null,e)),Qg(function(){!(ne&6)&&nr()}),n=null;else{switch(Pp(r)){case 1:n=Cd;break;case 4:n=Ap;break;case 16:n=yi;break;case 536870912:n=Lp;break;default:n=yi}n=r0(n,Qf.bind(null,e))}e.callbackPriority=t,e.callbackNode=n}}function Qf(e,t){if(di=-1,ci=0,ne&6)throw Error(N(327));var n=e.callbackNode;if(aa()&&e.callbackNode!==n)return null;var r=bi(e,e===Fe?Be:0);if(r===0)return null;if(r&30||r&e.expiredLanes||t)t=Fi(e,r);else{t=r;var a=ne;ne|=2;var o=Zf();(Fe!==e||Be!==t)&&(xn=null,ua=Ee()+500,ur(e,t));do try{bv();break}catch(l){qf(e,l)}while(!0);Fd(),Di.current=o,ne=a,Ae!==null?t=0:(Fe=null,Be=0,t=Ie)}if(t!==0){if(t===2&&(a=kl(e),a!==0&&(r=a,t=Ql(e,a))),t===1)throw n=xo,ur(e,0),Hn(e,r),vt(e,Ee()),n;if(t===6)Hn(e,r);else{if(a=e.current.alternate,!(r&30)&&!wv(a)&&(t=Fi(e,r),t===2&&(o=kl(e),o!==0&&(r=o,t=Ql(e,o))),t===1))throw n=xo,ur(e,0),Hn(e,r),vt(e,Ee()),n;switch(e.finishedWork=a,e.finishedLanes=r,t){case 0:case 1:throw Error(N(345));case 2:lr(e,pt,xn);break;case 3:if(Hn(e,r),(r&130023424)===r&&(t=ec+500-Ee(),10<t)){if(bi(e,0)!==0)break;if(a=e.suspendedLanes,(a&r)!==r){at(),e.pingedLanes|=e.suspendedLanes&a;break}e.timeoutHandle=Al(lr.bind(null,e,pt,xn),t);break}lr(e,pt,xn);break;case 4:if(Hn(e,r),(r&4194240)===r)break;for(t=e.eventTimes,a=-1;0<r;){var i=31-Jt(r);o=1<<i,i=t[i],i>a&&(a=i),r&=~o}if(r=a,r=Ee()-r,r=(120>r?120:480>r?480:1080>r?1080:1920>r?1920:3e3>r?3e3:4320>r?4320:1960*xv(r/1960))-r,10<r){e.timeoutHandle=Al(lr.bind(null,e,pt,xn),r);break}lr(e,pt,xn);break;case 5:lr(e,pt,xn);break;default:throw Error(N(329))}}}return vt(e,Ee()),e.callbackNode===n?Qf.bind(null,e):null}function Ql(e,t){var n=Ya;return e.current.memoizedState.isDehydrated&&(ur(e,t).flags|=256),e=Fi(e,t),e!==2&&(t=pt,pt=n,t!==null&&ql(t)),e}function ql(e){pt===null?pt=e:pt.push.apply(pt,e)}function wv(e){for(var t=e;;){if(t.flags&16384){var n=t.updateQueue;if(n!==null&&(n=n.stores,n!==null))for(var r=0;r<n.length;r++){var a=n[r],o=a.getSnapshot;a=a.value;try{if(!tn(o(),a))return!1}catch{return!1}}}if(n=t.child,t.subtreeFlags&16384&&n!==null)n.return=t,t=n;else{if(t===e)break;for(;t.sibling===null;){if(t.return===null||t.return===e)return!0;t=t.return}t.sibling.return=t.return,t=t.sibling}}return!0}function Hn(e,t){for(t&=~Jd,t&=~ts,e.suspendedLanes|=t,e.pingedLanes&=~t,e=e.expirationTimes;0<t;){var n=31-Jt(t),r=1<<n;e[n]=-1,t&=~r}}function Ih(e){if(ne&6)throw Error(N(327));aa();var t=bi(e,0);if(!(t&1))return vt(e,Ee()),null;var n=Fi(e,t);if(e.tag!==0&&n===2){var r=kl(e);r!==0&&(t=r,n=Ql(e,r))}if(n===1)throw n=xo,ur(e,0),Hn(e,t),vt(e,Ee()),n;if(n===6)throw Error(N(345));return e.finishedWork=e.current.alternate,e.finishedLanes=t,lr(e,pt,xn),vt(e,Ee()),null}function tc(e,t){var n=ne;ne|=1;try{return e(t)}finally{ne=n,ne===0&&(ua=Ee()+500,qi&&nr())}}function wr(e){Bn!==null&&Bn.tag===0&&!(ne&6)&&aa();var t=ne;ne|=1;var n=Bt.transition,r=ae;try{if(Bt.transition=null,ae=1,e)return e()}finally{ae=r,Bt.transition=n,ne=t,!(ne&6)&&nr()}}function nc(){St=qr.current,ce(qr)}function ur(e,t){e.finishedWork=null,e.finishedLanes=0;var n=e.timeoutHandle;if(n!==-1&&(e.timeoutHandle=-1,Yg(n)),Ae!==null)for(n=Ae.return;n!==null;){var r=n;switch(Dd(r),r.tag){case 1:r=r.type.childContextTypes,r!=null&&Ci();break;case 3:ca(),ce(mt),ce(Qe),Vd();break;case 5:Ud(r);break;case 4:ca();break;case 13:ce(pe);break;case 19:ce(pe);break;case 10:Hd(r.type._context);break;case 22:case 23:nc()}n=n.return}if(Fe=e,Ae=e=Qn(e.current,null),Be=St=t,Ie=0,xo=null,Jd=ts=xr=0,pt=Ya=null,cr!==null){for(t=0;t<cr.length;t++)if(n=cr[t],r=n.interleaved,r!==null){n.interleaved=null;var a=r.next,o=n.pending;if(o!==null){var i=o.next;o.next=a,r.next=i}n.pending=r}cr=null}return e}function qf(e,t){do{var n=Ae;try{if(Fd(),ii.current=Mi,Ii){for(var r=fe.memoizedState;r!==null;){var a=r.queue;a!==null&&(a.pending=null),r=r.next}Ii=!1}if(vr=0,$e=Pe=fe=null,Ka=!1,mo=0,Zd.current=null,n===null||n.return===null){Ie=1,xo=t,Ae=null;break}e:{var o=e,i=n.return,l=n,d=t;if(t=Be,l.flags|=32768,d!==null&&typeof d=="object"&&typeof d.then=="function"){var u=d,g=l,x=g.tag;if(!(g.mode&1)&&(x===0||x===11||x===15)){var w=g.alternate;w?(g.updateQueue=w.updateQueue,g.memoizedState=w.memoizedState,g.lanes=w.lanes):(g.updateQueue=null,g.memoizedState=null)}var E=bh(i);if(E!==null){E.flags&=-257,kh(E,i,l,o,t),E.mode&1&&yh(o,u,t),t=E,d=u;var R=t.updateQueue;if(R===null){var C=new Set;C.add(d),t.updateQueue=C}else R.add(d);break e}else{if(!(t&1)){yh(o,u,t),rc();break e}d=Error(N(426))}}else if(ue&&l.mode&1){var D=bh(i);if(D!==null){!(D.flags&65536)&&(D.flags|=256),kh(D,i,l,o,t),$d(ha(d,l));break e}}o=d=ha(d,l),Ie!==4&&(Ie=2),Ya===null?Ya=[o]:Ya.push(o),o=i;do{switch(o.tag){case 3:o.flags|=65536,t&=-t,o.lanes|=t;var h=If(o,d,t);fh(o,h);break e;case 1:l=d;var p=o.type,f=o.stateNode;if(!(o.flags&128)&&(typeof p.getDerivedStateFromError=="function"||f!==null&&typeof f.componentDidCatch=="function"&&(Xn===null||!Xn.has(f)))){o.flags|=65536,t&=-t,o.lanes|=t;var m=Mf(o,l,t);fh(o,m);break e}}o=o.return}while(o!==null)}e0(n)}catch(y){t=y,Ae===n&&n!==null&&(Ae=n=n.return);continue}break}while(!0)}function Zf(){var e=Di.current;return Di.current=Mi,e===null?Mi:e}function rc(){(Ie===0||Ie===3||Ie===2)&&(Ie=4),Fe===null||!(xr&268435455)&&!(ts&268435455)||Hn(Fe,Be)}function Fi(e,t){var n=ne;ne|=2;var r=Zf();(Fe!==e||Be!==t)&&(xn=null,ur(e,t));do try{yv();break}catch(a){qf(e,a)}while(!0);if(Fd(),ne=n,Di.current=r,Ae!==null)throw Error(N(261));return Fe=null,Be=0,Ie}function yv(){for(;Ae!==null;)Jf(Ae)}function bv(){for(;Ae!==null&&!Gm();)Jf(Ae)}function Jf(e){var t=n0(e.alternate,e,St);e.memoizedProps=e.pendingProps,t===null?e0(e):Ae=t,Zd.current=null}function e0(e){var t=e;do{var n=t.alternate;if(e=t.return,t.flags&32768){if(n=fv(n,t),n!==null){n.flags&=32767,Ae=n;return}if(e!==null)e.flags|=32768,e.subtreeFlags=0,e.deletions=null;else{Ie=6,Ae=null;return}}else if(n=pv(n,t,St),n!==null){Ae=n;return}if(t=t.sibling,t!==null){Ae=t;return}Ae=t=e}while(t!==null);Ie===0&&(Ie=5)}function lr(e,t,n){var r=ae,a=Bt.transition;try{Bt.transition=null,ae=1,kv(e,t,n,r)}finally{Bt.transition=a,ae=r}return null}function kv(e,t,n,r){do aa();while(Bn!==null);if(ne&6)throw Error(N(327));n=e.finishedWork;var a=e.finishedLanes;if(n===null)return null;if(e.finishedWork=null,e.finishedLanes=0,n===e.current)throw Error(N(177));e.callbackNode=null,e.callbackPriority=0;var o=n.lanes|n.childLanes;if(ng(e,o),e===Fe&&(Ae=Fe=null,Be=0),!(n.subtreeFlags&2064)&&!(n.flags&2064)||Wo||(Wo=!0,r0(yi,function(){return aa(),null})),o=(n.flags&15990)!==0,n.subtreeFlags&15990||o){o=Bt.transition,Bt.transition=null;var i=ae;ae=1;var l=ne;ne|=4,Zd.current=null,gv(e,n),Xf(n,e),Bg(_l),ki=!!Rl,_l=Rl=null,e.current=n,vv(n),Km(),ne=l,ae=i,Bt.transition=o}else e.current=n;if(Wo&&(Wo=!1,Bn=e,zi=a),o=e.pendingLanes,o===0&&(Xn=null),Qm(n.stateNode),vt(e,Ee()),t!==null)for(r=e.onRecoverableError,n=0;n<t.length;n++)a=t[n],r(a.value,{componentStack:a.stack,digest:a.digest});if($i)throw $i=!1,e=Xl,Xl=null,e;return zi&1&&e.tag!==0&&aa(),o=e.pendingLanes,o&1?e===Yl?Qa++:(Qa=0,Yl=e):Qa=0,nr(),null}function aa(){if(Bn!==null){var e=Pp(zi),t=Bt.transition,n=ae;try{if(Bt.transition=null,ae=16>e?16:e,Bn===null)var r=!1;else{if(e=Bn,Bn=null,zi=0,ne&6)throw Error(N(331));var a=ne;for(ne|=4,M=e.current;M!==null;){var o=M,i=o.child;if(M.flags&16){var l=o.deletions;if(l!==null){for(var d=0;d<l.length;d++){var u=l[d];for(M=u;M!==null;){var g=M;switch(g.tag){case 0:case 11:case 15:Xa(8,g,o)}var x=g.child;if(x!==null)x.return=g,M=x;else for(;M!==null;){g=M;var w=g.sibling,E=g.return;if(Vf(g),g===u){M=null;break}if(w!==null){w.return=E,M=w;break}M=E}}}var R=o.alternate;if(R!==null){var C=R.child;if(C!==null){R.child=null;do{var D=C.sibling;C.sibling=null,C=D}while(C!==null)}}M=o}}if(o.subtreeFlags&2064&&i!==null)i.return=o,M=i;else e:for(;M!==null;){if(o=M,o.flags&2048)switch(o.tag){case 0:case 11:case 15:Xa(9,o,o.return)}var h=o.sibling;if(h!==null){h.return=o.return,M=h;break e}M=o.return}}var p=e.current;for(M=p;M!==null;){i=M;var f=i.child;if(i.subtreeFlags&2064&&f!==null)f.return=i,M=f;else e:for(i=p;M!==null;){if(l=M,l.flags&2048)try{switch(l.tag){case 0:case 11:case 15:es(9,l)}}catch(y){ye(l,l.return,y)}if(l===i){M=null;break e}var m=l.sibling;if(m!==null){m.return=l.return,M=m;break e}M=l.return}}if(ne=a,nr(),hn&&typeof hn.onPostCommitFiberRoot=="function")try{hn.onPostCommitFiberRoot(Gi,e)}catch{}r=!0}return r}finally{ae=n,Bt.transition=t}}return!1}function Mh(e,t,n){t=ha(n,t),t=If(e,t,1),e=Kn(e,t,1),t=at(),e!==null&&(ko(e,1,t),vt(e,t))}function ye(e,t,n){if(e.tag===3)Mh(e,e,n);else for(;t!==null;){if(t.tag===3){Mh(t,e,n);break}else if(t.tag===1){var r=t.stateNode;if(typeof t.type.getDerivedStateFromError=="function"||typeof r.componentDidCatch=="function"&&(Xn===null||!Xn.has(r))){e=ha(n,e),e=Mf(t,e,1),t=Kn(t,e,1),e=at(),t!==null&&(ko(t,1,e),vt(t,e));break}}t=t.return}}function Ev(e,t,n){var r=e.pingCache;r!==null&&r.delete(t),t=at(),e.pingedLanes|=e.suspendedLanes&n,Fe===e&&(Be&n)===n&&(Ie===4||Ie===3&&(Be&130023424)===Be&&500>Ee()-ec?ur(e,0):Jd|=n),vt(e,t)}function t0(e,t){t===0&&(e.mode&1?(t=Po,Po<<=1,!(Po&130023424)&&(Po=4194304)):t=1);var n=at();e=Rn(e,t),e!==null&&(ko(e,t,n),vt(e,n))}function Sv(e){var t=e.memoizedState,n=0;t!==null&&(n=t.retryLane),t0(e,n)}function Tv(e,t){var n=0;switch(e.tag){case 13:var r=e.stateNode,a=e.memoizedState;a!==null&&(n=a.retryLane);break;case 19:r=e.stateNode;break;default:throw Error(N(314))}r!==null&&r.delete(t),t0(e,n)}var n0;n0=function(e,t,n){if(e!==null)if(e.memoizedProps!==t.pendingProps||mt.current)ft=!0;else{if(!(e.lanes&n)&&!(t.flags&128))return ft=!1,uv(e,t,n);ft=!!(e.flags&131072)}else ft=!1,ue&&t.flags&1048576&&of(t,Ni,t.index);switch(t.lanes=0,t.tag){case 2:var r=t.type;li(e,t),e=t.pendingProps;var a=sa(t,Qe.current);ra(t,n),a=Kd(null,t,r,e,a,n);var o=Xd();return t.flags|=1,typeof a=="object"&&a!==null&&typeof a.render=="function"&&a.$$typeof===void 0?(t.tag=1,t.memoizedState=null,t.updateQueue=null,gt(r)?(o=!0,Ri(t)):o=!1,t.memoizedState=a.state!==null&&a.state!==void 0?a.state:null,Bd(t),a.updater=Ji,t.stateNode=a,a._reactInternals=t,$l(t,r,e,n),t=Hl(null,t,r,!0,o,n)):(t.tag=0,ue&&o&&Md(t),rt(null,t,a,n),t=t.child),t;case 16:r=t.elementType;e:{switch(li(e,t),e=t.pendingProps,a=r._init,r=a(r._payload),t.type=r,a=t.tag=Rv(r),e=Xt(r,e),a){case 0:t=Fl(null,t,r,e,n);break e;case 1:t=Th(null,t,r,e,n);break e;case 11:t=Eh(null,t,r,e,n);break e;case 14:t=Sh(null,t,r,Xt(r.type,e),n);break e}throw Error(N(306,r,""))}return t;case 0:return r=t.type,a=t.pendingProps,a=t.elementType===r?a:Xt(r,a),Fl(e,t,r,a,n);case 1:return r=t.type,a=t.pendingProps,a=t.elementType===r?a:Xt(r,a),Th(e,t,r,a,n);case 3:e:{if(Ff(t),e===null)throw Error(N(387));r=t.pendingProps,o=t.memoizedState,a=o.element,uf(e,t),Oi(t,r,null,n);var i=t.memoizedState;if(r=i.element,o.isDehydrated)if(o={element:r,isDehydrated:!1,cache:i.cache,pendingSuspenseBoundaries:i.pendingSuspenseBoundaries,transitions:i.transitions},t.updateQueue.baseState=o,t.memoizedState=o,t.flags&256){a=ha(Error(N(423)),t),t=Ch(e,t,r,n,a);break e}else if(r!==a){a=ha(Error(N(424)),t),t=Ch(e,t,r,n,a);break e}else for(Rt=Gn(t.stateNode.containerInfo.firstChild),_t=t,ue=!0,Qt=null,n=cf(t,null,r,n),t.child=n;n;)n.flags=n.flags&-3|4096,n=n.sibling;else{if(la(),r===a){t=_n(e,t,n);break e}rt(e,t,r,n)}t=t.child}return t;case 5:return pf(t),e===null&&Il(t),r=t.type,a=t.pendingProps,o=e!==null?e.memoizedProps:null,i=a.children,Nl(r,a)?i=null:o!==null&&Nl(r,o)&&(t.flags|=32),zf(e,t),rt(e,t,i,n),t.child;case 6:return e===null&&Il(t),null;case 13:return Hf(e,t,n);case 4:return Wd(t,t.stateNode.containerInfo),r=t.pendingProps,e===null?t.child=da(t,null,r,n):rt(e,t,r,n),t.child;case 11:return r=t.type,a=t.pendingProps,a=t.elementType===r?a:Xt(r,a),Eh(e,t,r,a,n);case 7:return rt(e,t,t.pendingProps,n),t.child;case 8:return rt(e,t,t.pendingProps.children,n),t.child;case 12:return rt(e,t,t.pendingProps.children,n),t.child;case 10:e:{if(r=t.type._context,a=t.pendingProps,o=t.memoizedProps,i=a.value,le(Ai,r._currentValue),r._currentValue=i,o!==null)if(tn(o.value,i)){if(o.children===a.children&&!mt.current){t=_n(e,t,n);break e}}else for(o=t.child,o!==null&&(o.return=t);o!==null;){var l=o.dependencies;if(l!==null){i=o.child;for(var d=l.firstContext;d!==null;){if(d.context===r){if(o.tag===1){d=Sn(-1,n&-n),d.tag=2;var u=o.updateQueue;if(u!==null){u=u.shared;var g=u.pending;g===null?d.next=d:(d.next=g.next,g.next=d),u.pending=d}}o.lanes|=n,d=o.alternate,d!==null&&(d.lanes|=n),Ml(o.return,n,t),l.lanes|=n;break}d=d.next}}else if(o.tag===10)i=o.type===t.type?null:o.child;else if(o.tag===18){if(i=o.return,i===null)throw Error(N(341));i.lanes|=n,l=i.alternate,l!==null&&(l.lanes|=n),Ml(i,n,t),i=o.sibling}else i=o.child;if(i!==null)i.return=o;else for(i=o;i!==null;){if(i===t){i=null;break}if(o=i.sibling,o!==null){o.return=i.return,i=o;break}i=i.return}o=i}rt(e,t,a.children,n),t=t.child}return t;case 9:return a=t.type,r=t.pendingProps.children,ra(t,n),a=Wt(a),r=r(a),t.flags|=1,rt(e,t,r,n),t.child;case 14:return r=t.type,a=Xt(r,t.pendingProps),a=Xt(r.type,a),Sh(e,t,r,a,n);case 15:return Df(e,t,t.type,t.pendingProps,n);case 17:return r=t.type,a=t.pendingProps,a=t.elementType===r?a:Xt(r,a),li(e,t),t.tag=1,gt(r)?(e=!0,Ri(t)):e=!1,ra(t,n),Pf(t,r,a),$l(t,r,a,n),Hl(null,t,r,!0,e,n);case 19:return jf(e,t,n);case 22:return $f(e,t,n)}throw Error(N(156,t.tag))};function r0(e,t){return Np(e,t)}function Cv(e,t,n,r){this.tag=e,this.key=n,this.sibling=this.child=this.return=this.stateNode=this.type=this.elementType=null,this.index=0,this.ref=null,this.pendingProps=t,this.dependencies=this.memoizedState=this.updateQueue=this.memoizedProps=null,this.mode=r,this.subtreeFlags=this.flags=0,this.deletions=null,this.childLanes=this.lanes=0,this.alternate=null}function Ht(e,t,n,r){return new Cv(e,t,n,r)}function ac(e){return e=e.prototype,!(!e||!e.isReactComponent)}function Rv(e){if(typeof e=="function")return ac(e)?1:0;if(e!=null){if(e=e.$$typeof,e===Ed)return 11;if(e===Sd)return 14}return 2}function Qn(e,t){var n=e.alternate;return n===null?(n=Ht(e.tag,t,e.key,e.mode),n.elementType=e.elementType,n.type=e.type,n.stateNode=e.stateNode,n.alternate=e,e.alternate=n):(n.pendingProps=t,n.type=e.type,n.flags=0,n.subtreeFlags=0,n.deletions=null),n.flags=e.flags&14680064,n.childLanes=e.childLanes,n.lanes=e.lanes,n.child=e.child,n.memoizedProps=e.memoizedProps,n.memoizedState=e.memoizedState,n.updateQueue=e.updateQueue,t=e.dependencies,n.dependencies=t===null?null:{lanes:t.lanes,firstContext:t.firstContext},n.sibling=e.sibling,n.index=e.index,n.ref=e.ref,n}function hi(e,t,n,r,a,o){var i=2;if(r=e,typeof e=="function")ac(e)&&(i=1);else if(typeof e=="string")i=5;else e:switch(e){case jr:return pr(n.children,a,o,t);case kd:i=8,a|=8;break;case sl:return e=Ht(12,n,t,a|2),e.elementType=sl,e.lanes=o,e;case ll:return e=Ht(13,n,t,a),e.elementType=ll,e.lanes=o,e;case dl:return e=Ht(19,n,t,a),e.elementType=dl,e.lanes=o,e;case up:return ns(n,a,o,t);default:if(typeof e=="object"&&e!==null)switch(e.$$typeof){case cp:i=10;break e;case hp:i=9;break e;case Ed:i=11;break e;case Sd:i=14;break e;case Dn:i=16,r=null;break e}throw Error(N(130,e==null?e:typeof e,""))}return t=Ht(i,n,t,a),t.elementType=e,t.type=r,t.lanes=o,t}function pr(e,t,n,r){return e=Ht(7,e,r,t),e.lanes=n,e}function ns(e,t,n,r){return e=Ht(22,e,r,t),e.elementType=up,e.lanes=n,e.stateNode={isHidden:!1},e}function zs(e,t,n){return e=Ht(6,e,null,t),e.lanes=n,e}function Fs(e,t,n){return t=Ht(4,e.children!==null?e.children:[],e.key,t),t.lanes=n,t.stateNode={containerInfo:e.containerInfo,pendingChildren:null,implementation:e.implementation},t}function _v(e,t,n,r,a){this.tag=t,this.containerInfo=e,this.finishedWork=this.pingCache=this.current=this.pendingChildren=null,this.timeoutHandle=-1,this.callbackNode=this.pendingContext=this.context=null,this.callbackPriority=0,this.eventTimes=ws(0),this.expirationTimes=ws(-1),this.entangledLanes=this.finishedLanes=this.mutableReadLanes=this.expiredLanes=this.pingedLanes=this.suspendedLanes=this.pendingLanes=0,this.entanglements=ws(0),this.identifierPrefix=r,this.onRecoverableError=a,this.mutableSourceEagerHydrationData=null}function oc(e,t,n,r,a,o,i,l,d){return e=new _v(e,t,n,l,d),t===1?(t=1,o===!0&&(t|=8)):t=0,o=Ht(3,null,null,t),e.current=o,o.stateNode=e,o.memoizedState={element:r,isDehydrated:n,cache:null,transitions:null,pendingSuspenseBoundaries:null},Bd(o),e}function Nv(e,t,n){var r=3<arguments.length&&arguments[3]!==void 0?arguments[3]:null;return{$$typeof:Hr,key:r==null?null:""+r,children:e,containerInfo:t,implementation:n}}function a0(e){if(!e)return Zn;e=e._reactInternals;e:{if(br(e)!==e||e.tag!==1)throw Error(N(170));var t=e;do{switch(t.tag){case 3:t=t.stateNode.context;break e;case 1:if(gt(t.type)){t=t.stateNode.__reactInternalMemoizedMergedChildContext;break e}}t=t.return}while(t!==null);throw Error(N(171))}if(e.tag===1){var n=e.type;if(gt(n))return rf(e,n,t)}return t}function o0(e,t,n,r,a,o,i,l,d){return e=oc(n,r,!0,e,a,o,i,l,d),e.context=a0(null),n=e.current,r=at(),a=Yn(n),o=Sn(r,a),o.callback=t??null,Kn(n,o,a),e.current.lanes=a,ko(e,a,r),vt(e,r),e}function rs(e,t,n,r){var a=t.current,o=at(),i=Yn(a);return n=a0(n),t.context===null?t.context=n:t.pendingContext=n,t=Sn(o,i),t.payload={element:e},r=r===void 0?null:r,r!==null&&(t.callback=r),e=Kn(a,t,i),e!==null&&(en(e,a,i,o),oi(e,a,i)),i}function Hi(e){if(e=e.current,!e.child)return null;switch(e.child.tag){case 5:return e.child.stateNode;default:return e.child.stateNode}}function Dh(e,t){if(e=e.memoizedState,e!==null&&e.dehydrated!==null){var n=e.retryLane;e.retryLane=n!==0&&n<t?n:t}}function ic(e,t){Dh(e,t),(e=e.alternate)&&Dh(e,t)}function Av(){return null}var i0=typeof reportError=="function"?reportError:function(e){console.error(e)};function sc(e){this._internalRoot=e}as.prototype.render=sc.prototype.render=function(e){var t=this._internalRoot;if(t===null)throw Error(N(409));rs(e,t,null,null)};as.prototype.unmount=sc.prototype.unmount=function(){var e=this._internalRoot;if(e!==null){this._internalRoot=null;var t=e.containerInfo;wr(function(){rs(null,e,null,null)}),t[Cn]=null}};function as(e){this._internalRoot=e}as.prototype.unstable_scheduleHydration=function(e){if(e){var t=Dp();e={blockedOn:null,target:e,priority:t};for(var n=0;n<Fn.length&&t!==0&&t<Fn[n].priority;n++);Fn.splice(n,0,e),n===0&&zp(e)}};function lc(e){return!(!e||e.nodeType!==1&&e.nodeType!==9&&e.nodeType!==11)}function os(e){return!(!e||e.nodeType!==1&&e.nodeType!==9&&e.nodeType!==11&&(e.nodeType!==8||e.nodeValue!==" react-mount-point-unstable "))}function $h(){}function Lv(e,t,n,r,a){if(a){if(typeof r=="function"){var o=r;r=function(){var u=Hi(i);o.call(u)}}var i=o0(t,r,e,0,null,!1,!1,"",$h);return e._reactRootContainer=i,e[Cn]=i.current,co(e.nodeType===8?e.parentNode:e),wr(),i}for(;a=e.lastChild;)e.removeChild(a);if(typeof r=="function"){var l=r;r=function(){var u=Hi(d);l.call(u)}}var d=oc(e,0,!1,null,null,!1,!1,"",$h);return e._reactRootContainer=d,e[Cn]=d.current,co(e.nodeType===8?e.parentNode:e),wr(function(){rs(t,d,n,r)}),d}function is(e,t,n,r,a){var o=n._reactRootContainer;if(o){var i=o;if(typeof a=="function"){var l=a;a=function(){var d=Hi(i);l.call(d)}}rs(t,i,e,a)}else i=Lv(n,t,e,a,r);return Hi(i)}Ip=function(e){switch(e.tag){case 3:var t=e.stateNode;if(t.current.memoizedState.isDehydrated){var n=Ma(t.pendingLanes);n!==0&&(Rd(t,n|1),vt(t,Ee()),!(ne&6)&&(ua=Ee()+500,nr()))}break;case 13:wr(function(){var r=Rn(e,1);if(r!==null){var a=at();en(r,e,1,a)}}),ic(e,1)}};_d=function(e){if(e.tag===13){var t=Rn(e,134217728);if(t!==null){var n=at();en(t,e,134217728,n)}ic(e,134217728)}};Mp=function(e){if(e.tag===13){var t=Yn(e),n=Rn(e,t);if(n!==null){var r=at();en(n,e,t,r)}ic(e,t)}};Dp=function(){return ae};$p=function(e,t){var n=ae;try{return ae=e,t()}finally{ae=n}};wl=function(e,t,n){switch(t){case"input":if(ul(e,n),t=n.name,n.type==="radio"&&t!=null){for(n=e;n.parentNode;)n=n.parentNode;for(n=n.querySelectorAll("input[name="+JSON.stringify(""+t)+'][type="radio"]'),t=0;t<n.length;t++){var r=n[t];if(r!==e&&r.form===e.form){var a=Qi(r);if(!a)throw Error(N(90));fp(r),ul(r,a)}}}break;case"textarea":gp(e,n);break;case"select":t=n.value,t!=null&&Jr(e,!!n.multiple,t,!1)}};Ep=tc;Sp=wr;var Ov={usingClientEntryPoint:!1,Events:[So,Vr,Qi,bp,kp,tc]},Sa={findFiberByHostInstance:dr,bundleType:0,version:"18.3.1",rendererPackageName:"react-dom"},Pv={bundleType:Sa.bundleType,version:Sa.version,rendererPackageName:Sa.rendererPackageName,rendererConfig:Sa.rendererConfig,overrideHookState:null,overrideHookStateDeletePath:null,overrideHookStateRenamePath:null,overrideProps:null,overridePropsDeletePath:null,overridePropsRenamePath:null,setErrorHandler:null,setSuspenseHandler:null,scheduleUpdate:null,currentDispatcherRef:An.ReactCurrentDispatcher,findHostInstanceByFiber:function(e){return e=Rp(e),e===null?null:e.stateNode},findFiberByHostInstance:Sa.findFiberByHostInstance||Av,findHostInstancesForRefresh:null,scheduleRefresh:null,scheduleRoot:null,setRefreshHandler:null,getCurrentFiber:null,reconcilerVersion:"18.3.1-next-f1338f8080-20240426"};if(typeof __REACT_DEVTOOLS_GLOBAL_HOOK__<"u"){var Uo=__REACT_DEVTOOLS_GLOBAL_HOOK__;if(!Uo.isDisabled&&Uo.supportsFiber)try{Gi=Uo.inject(Pv),hn=Uo}catch{}}At.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED=Ov;At.createPortal=function(e,t){var n=2<arguments.length&&arguments[2]!==void 0?arguments[2]:null;if(!lc(t))throw Error(N(200));return Nv(e,t,null,n)};At.createRoot=function(e,t){if(!lc(e))throw Error(N(299));var n=!1,r="",a=i0;return t!=null&&(t.unstable_strictMode===!0&&(n=!0),t.identifierPrefix!==void 0&&(r=t.identifierPrefix),t.onRecoverableError!==void 0&&(a=t.onRecoverableError)),t=oc(e,1,!1,null,null,n,!1,r,a),e[Cn]=t.current,co(e.nodeType===8?e.parentNode:e),new sc(t)};At.findDOMNode=function(e){if(e==null)return null;if(e.nodeType===1)return e;var t=e._reactInternals;if(t===void 0)throw typeof e.render=="function"?Error(N(188)):(e=Object.keys(e).join(","),Error(N(268,e)));return e=Rp(t),e=e===null?null:e.stateNode,e};At.flushSync=function(e){return wr(e)};At.hydrate=function(e,t,n){if(!os(t))throw Error(N(200));return is(null,e,t,!0,n)};At.hydrateRoot=function(e,t,n){if(!lc(e))throw Error(N(405));var r=n!=null&&n.hydratedSources||null,a=!1,o="",i=i0;if(n!=null&&(n.unstable_strictMode===!0&&(a=!0),n.identifierPrefix!==void 0&&(o=n.identifierPrefix),n.onRecoverableError!==void 0&&(i=n.onRecoverableError)),t=o0(t,null,e,1,n??null,a,!1,o,i),e[Cn]=t.current,co(e),r)for(e=0;e<r.length;e++)n=r[e],a=n._getVersion,a=a(n._source),t.mutableSourceEagerHydrationData==null?t.mutableSourceEagerHydrationData=[n,a]:t.mutableSourceEagerHydrationData.push(n,a);return new as(t)};At.render=function(e,t,n){if(!os(t))throw Error(N(200));return is(null,e,t,!1,n)};At.unmountComponentAtNode=function(e){if(!os(e))throw Error(N(40));return e._reactRootContainer?(wr(function(){is(null,null,e,!1,function(){e._reactRootContainer=null,e[Cn]=null})}),!0):!1};At.unstable_batchedUpdates=tc;At.unstable_renderSubtreeIntoContainer=function(e,t,n,r){if(!os(n))throw Error(N(200));if(e==null||e._reactInternals===void 0)throw Error(N(38));return is(e,t,n,!1,r)};At.version="18.3.1-next-f1338f8080-20240426";function s0(){if(!(typeof __REACT_DEVTOOLS_GLOBAL_HOOK__>"u"||typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE!="function"))try{__REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(s0)}catch(e){console.error(e)}}s0(),ip.exports=At;var Iv=ip.exports,l0,zh=Iv;l0=zh.createRoot,zh.hydrateRoot;const pa=10000n,Mv=350n,Fh=pa-Mv,Ct=100000n,ji=1,dn=20,dc=["easy","medium","hard"],Bi="easy",qt={easy:[{id:"dud",cls:"standard",multiplierBps:0n,weight:40000n},{id:"q25",cls:"standard",multiplierBps:2500n,weight:17000n},{id:"h50",cls:"standard",multiplierBps:5000n,weight:16000n},{id:"x1",cls:"standard",multiplierBps:10000n,weight:14000n},{id:"x15",cls:"standard",multiplierBps:15000n,weight:5000n},{id:"x2",cls:"standard",multiplierBps:20000n,weight:2200n},{id:"x3",cls:"standard",multiplierBps:30000n,weight:800n},{id:"g5",cls:"gold",multiplierBps:50000n,weight:2119n},{id:"g8",cls:"gold",multiplierBps:80000n,weight:1300n},{id:"g12",cls:"gold",multiplierBps:120000n,weight:810n},{id:"g20",cls:"gold",multiplierBps:200000n,weight:450n},{id:"g35",cls:"gold",multiplierBps:350000n,weight:201n},{id:"g60",cls:"gold",multiplierBps:600000n,weight:70n},{id:"g100",cls:"gold",multiplierBps:1000000n,weight:50n}],medium:[{id:"dud",cls:"standard",multiplierBps:0n,weight:52000n},{id:"h50",cls:"standard",multiplierBps:5000n,weight:17000n},{id:"x1",cls:"standard",multiplierBps:10000n,weight:15000n},{id:"x2",cls:"standard",multiplierBps:20000n,weight:8000n},{id:"x4",cls:"standard",multiplierBps:40000n,weight:4000n},{id:"g5",cls:"gold",multiplierBps:50000n,weight:2150n},{id:"g8",cls:"gold",multiplierBps:80000n,weight:645n},{id:"g15",cls:"gold",multiplierBps:150000n,weight:1000n},{id:"g40",cls:"gold",multiplierBps:400000n,weight:196n},{id:"g250",cls:"gold",multiplierBps:2500000n,weight:9n}],hard:[{id:"dud",cls:"standard",multiplierBps:0n,weight:65000n},{id:"h50",cls:"standard",multiplierBps:5000n,weight:14000n},{id:"x1",cls:"standard",multiplierBps:10000n,weight:10000n},{id:"x25",cls:"standard",multiplierBps:25000n,weight:5500n},{id:"x6",cls:"standard",multiplierBps:60000n,weight:3000n},{id:"g10",cls:"gold",multiplierBps:100000n,weight:1593n},{id:"g20",cls:"gold",multiplierBps:200000n,weight:241n},{id:"g25",cls:"gold",multiplierBps:250000n,weight:600n},{id:"g100",cls:"gold",multiplierBps:1000000n,weight:60n},{id:"g1000",cls:"gold",multiplierBps:10000000n,weight:6n}]},Dv={easy:[["dud","standard",0n,40000n],["q25","standard",2500n,17000n],["h50","standard",5000n,16000n],["x1","standard",10000n,14000n],["x15","standard",15000n,5000n],["x2","standard",20000n,2200n],["x3","standard",30000n,800n],["g5","gold",50000n,2119n],["g8","gold",80000n,1300n],["g12","gold",120000n,810n],["g20","gold",200000n,450n],["g35","gold",350000n,201n],["g60","gold",600000n,70n],["g100","gold",1000000n,50n]],medium:[["dud","standard",0n,52000n],["h50","standard",5000n,17000n],["x1","standard",10000n,15000n],["x2","standard",20000n,8000n],["x4","standard",40000n,4000n],["g5","gold",50000n,2150n],["g8","gold",80000n,645n],["g15","gold",150000n,1000n],["g40","gold",400000n,196n],["g250","gold",2500000n,9n]],hard:[["dud","standard",0n,65000n],["h50","standard",5000n,14000n],["x1","standard",10000n,10000n],["x25","standard",25000n,5500n],["x6","standard",60000n,3000n],["g10","gold",100000n,1593n],["g20","gold",200000n,241n],["g25","gold",250000n,600n],["g100","gold",1000000n,60n],["g1000","gold",10000000n,6n]]},ui={easy:qt.easy.filter(e=>e.cls==="gold").reduce((e,t)=>e+t.weight,0n),medium:qt.medium.filter(e=>e.cls==="gold").reduce((e,t)=>e+t.weight,0n),hard:qt.hard.filter(e=>e.cls==="gold").reduce((e,t)=>e+t.weight,0n)},fr={easy:Number(Ct/ui.easy),medium:Number(Ct/ui.medium),hard:Number(Ct/ui.hard)},jt={easy:qt.easy[qt.easy.length-1].multiplierBps,medium:qt.medium[qt.medium.length-1].multiplierBps,hard:qt.hard[qt.hard.length-1].multiplierBps};function $a(e,t=Bi){if(e<0n||e>=Ct)throw new Error(`vending: roll ${e} out of band [0, ${Ct})`);let n=0n;for(const r of qt[t])if(n+=r.weight,e<n)return r;throw new Error("vending: prize table walk fell through")}function wo(e,t){if(e<0n)throw new Error("vending: wager cannot be negative");if(t<0n)throw new Error("vending: multiplier bps cannot be negative");return e*t/pa}function $v(e,t){if(e<=0n)throw new Error("vending: total wager must be positive");if(t<0n)throw new Error("vending: total payout cannot be negative");return t*pa/e}function Zt(e){if(e<0n)return"0.00x";const t=e/pa,n=e%pa/100n;return`${t}.${n.toString().padStart(2,"0")}x`}function be(e){const t=e<0n,n=t?-e:e,r=n/1000000n,a=(n%1000000n/10000n).toString().padStart(2,"0");return`${t?"-":""}${r}.${a}`}function zv(){for(const e of dc){const t=qt[e],n=Dv[e];if(t.length!==n.length)throw new Error(`vending math drift (${e}): table length mismatch`);for(let i=0;i<t.length;i++){const l=t[i],[d,u,g,x]=n[i];if(l.id!==d||l.cls!==u||l.multiplierBps!==g||l.weight!==x)throw new Error(`vending math drift (${e}): row ${i} (${l.id}) ≠ golden (${d})`)}let r=0n,a=0n;for(const i of t)r+=i.weight,a+=i.weight*i.multiplierBps;if(r!==Ct)throw new Error(`vending math drift (${e}): Σ weights ${r} ≠ ${Ct}`);if(a!==Fh*Ct)throw new Error(`vending RTP drift (${e}): Σ w·v = ${a} ≠ ${Fh*Ct}`);const o=Ct-ui[e];if($a(0n,e).id!=="dud")throw new Error(`vending drift (${e}): roll 0 ≠ dud`);if($a(Ct-1n,e).multiplierBps!==jt[e])throw new Error(`vending drift (${e}): last roll ≠ top row`);if($a(o,e).cls!=="gold")throw new Error(`vending drift (${e}): roll ${o} not gold`);if($a(o-1n,e).cls!=="standard")throw new Error(`vending drift (${e}): roll ${o-1n} not standard`)}if(fr.easy!==20||fr.medium!==25||fr.hard!==40)throw new Error("vending drift: tier gold odds ladder changed");if(jt.easy!==1000000n||jt.medium!==2500000n||jt.hard!==10000000n)throw new Error("vending drift: tier max-multiplier ladder changed");if(wo(10000000n,2500n)!==2500000n)throw new Error("vending settle drift: 10 USDC × 0.25× ≠ 2.50 USDC");if(wo(333333n,2500n)!==83333n)throw new Error("vending settle drift: floor(333333 × 2500 / 10000) ≠ 83333")}zv();const zn=520,Pr=760,Zl=780,Fv=Zl/zn,S={x:42,y:18,w:436,h:700,r:20},G={x:66,y:40,w:388,h:58},O={x:74,y:118,w:372,h:400},Ir=[208,308,408,508],Mr=[118,186,254,322,390],Dr=Ir.length*Mr.length,Hv=Dr,Tr=46,Tt=58,z={x:150,y:628,w:220,h:64},Hh=68,jh=92,jv=240,Bh=2600,$r=["A","B","C","D"],yn=5;function Jl(e){return`${$r[Math.floor(e/yn)]??"?"}${e%yn+1}`}const vn=380,za=240,ed=90,d0=170,Ta=90,Hs=110,Wh=[{dx:-58,dy:13,rot:82},{dx:22,dy:15,rot:-76},{dx:74,dy:11,rot:68},{dx:-16,dy:6,rot:-58},{dx:-62,dy:-2,rot:-78},{dx:42,dy:-3,rot:84},{dx:-4,dy:-9,rot:-68},{dx:28,dy:-15,rot:62},{dx:-38,dy:-17,rot:-84},{dx:6,dy:-21,rot:74},{dx:-76,dy:8,rot:-64},{dx:58,dy:12,rot:78},{dx:-28,dy:14,rot:70},{dx:12,dy:-2,rot:-82},{dx:-50,dy:-12,rot:66},{dx:66,dy:-8,rot:-70},{dx:34,dy:-20,rot:-60},{dx:-12,dy:-24,rot:80},{dx:-60,dy:-22,rot:-72},{dx:48,dy:-24,rot:64}],Bv=2745.91/444.31,js=30,Wv=34,Vo=120,Uv=.16,Bs=vn+za+ed+d0,Vv=420,Q={bodyEdge:"#C2B8A6",headerBg:"#0b0e13",neon:"#00F0FF",ink:"#0D0F15",glassBg:"#10141b",glassEdge:"#2a313c",shelf:"#8f98a4",coil:"#aab3bf",packBody:"#2b5e74",packEdge:"#1d4356",packEmblem:"#f0b542",goldBody:"#f0b542",goldEdge:"#b07f22",goldEmblem:"#7a5510",trayLip:"#9aa3af",flapTop:"#d7dce3",flapBottom:"#a7b0bc",floorShadow:"rgba(0,0,0,0.35)"};function Go(e){let t=e>>>0;return()=>{t|=0,t=t+1831565813|0;let n=Math.imul(t^t>>>15,1|t);return n=n+Math.imul(n^n>>>7,61|n)^n,((n^n>>>14)>>>0)/4294967296}}const Gv=[{x:55,y:44,t:"spark-burst",s:.9,r:-10,a:.82,band:"headerFlank"},{x:61,y:76,t:"hex-pip",s:.9,r:14,a:.82,band:"headerFlank"},{x:56,y:106,t:"orbit-ring",s:.9,r:-6,a:.82,band:"headerFlank"},{x:54,y:225,t:"sparkle-diamond",s:.7,r:8,a:.82,band:"glassFlank"},{x:61,y:392,t:"drop-arc",s:.7,r:-14,a:.82,band:"glassFlank"},{x:57,y:556,t:"coil-loop",s:.9,r:4,a:.82,band:"mechFlank"},{x:54,y:602,t:"stack-tally",s:.9,r:-8,a:.82,band:"mechFlank"},{x:59,y:655,t:"sparkle-diamond",s:1,r:12,a:.82,band:"trayFlank"},{x:56,y:698,t:"hex-pip",s:.9,r:-4,a:.82,band:"trayFlank"},{x:465,y:44,t:"orbit-ring",s:.9,r:10,a:.82,band:"headerFlank"},{x:459,y:76,t:"coil-loop",s:.9,r:-14,a:.82,band:"headerFlank"},{x:463,y:106,t:"hex-pip",s:.9,r:6,a:.82,band:"headerFlank"},{x:466,y:225,t:"stack-tally",s:.7,r:-8,a:.82,band:"glassFlank"},{x:460,y:392,t:"sparkle-diamond",s:.7,r:14,a:.82,band:"glassFlank"},{x:464,y:556,t:"drop-arc",s:.9,r:-4,a:.82,band:"mechFlank"},{x:461,y:602,t:"spark-burst",s:.9,r:8,a:.82,band:"mechFlank"},{x:458,y:655,t:"coil-loop",s:1,r:-12,a:.82,band:"trayFlank"},{x:462,y:698,t:"orbit-ring",s:.9,r:4,a:.82,band:"trayFlank"},{x:100,y:29,t:"loop-knot",s:.75,r:-8,a:.6,band:"collar"},{x:420,y:30,t:"hex-pip",s:.75,r:12,a:.6,band:"collar"},{x:110,y:108,t:"drop-arc",s:.75,r:6,a:.6,band:"collar"},{x:410,y:108,t:"spark-burst",s:.75,r:-10,a:.6,band:"collar"},{x:104,y:652,t:"sparkle-diamond",s:1,r:-8,a:.82,band:"trayFlank"},{x:416,y:652,t:"spark-burst",s:1,r:6,a:.82,band:"trayFlank"},{x:150,y:705,t:"stack-tally",s:.9,r:-6,a:.82,band:"skirt"},{x:370,y:705,t:"drop-arc",s:.9,r:10,a:.82,band:"skirt"},{x:92,y:703,t:"hex-pip",s:.7,r:8,a:.7,band:"skirt"},{x:428,y:703,t:"coil-loop",s:.7,r:-12,a:.7,band:"skirt"},{x:104,y:533,t:"spark-burst",s:.8,r:12,a:.75,band:"mechFlank"},{x:140,y:534,t:"loop-knot",s:.7,r:-6,a:.75,band:"mechFlank"},{x:382,y:533,t:"orbit-ring",s:.8,r:6,a:.75,band:"mechFlank"},{x:418,y:534,t:"stack-tally",s:.8,r:-10,a:.75,band:"mechFlank"}];function kt(e,t,n,r=!1){const a=n.map(([o,i])=>[o+(t()*2-1)*.8,i+(t()*2-1)*.8]);e.beginPath(),e.moveTo(a[0][0],a[0][1]);for(let o=1;o<a.length;o++){const[i,l]=a[o-1],[d,u]=a[o],g=d-i,x=u-l,w=Math.hypot(g,x)||1,E=(t()*2-1)*1.5;e.quadraticCurveTo((i+d)/2+-x/w*E,(l+u)/2+g/w*E,d,u)}r&&e.closePath()}function Ws(e,t,n=0,r=Math.PI*2){const a=[];for(let o=0;o<=t;o++){const i=n+(r-n)*o/t;a.push([Math.cos(i)*e,Math.sin(i)*e])}return a}function Kv(e,t,n){switch(e.strokeStyle=Q.ink,e.lineWidth=2.2,e.lineJoin="round",e.lineCap="round",t){case"coil-loop":{const r=[];for(let a=0;a<=22;a++){const o=a/22*Math.PI*2*2.5,i=2+5*o/(Math.PI*2*2.5);r.push([Math.cos(o)*i,Math.sin(o)*i])}kt(e,n,r),e.stroke();break}case"hex-pip":{const r=[];for(let a=0;a<6;a++){const o=Math.PI/3*a-Math.PI/6;r.push([Math.cos(o)*5,Math.sin(o)*5])}kt(e,n,r,!0),e.stroke(),kt(e,n,[[5,-3],[7.5,-5]]),e.stroke();break}case"spark-burst":{for(let r=0;r<5;r++){const a=Math.PI*2*r/5-Math.PI/2,o=2,i=r%2===0?7:4.5;kt(e,n,[[Math.cos(a)*o,Math.sin(a)*o],[Math.cos(a)*i,Math.sin(a)*i]]),e.stroke()}break}case"orbit-ring":{kt(e,n,Ws(4,10),!0),e.stroke(),kt(e,n,Ws(6.5,12),!0),e.stroke();for(let r=0;r<3;r++){const a=Math.PI*2*r/3+.5;kt(e,n,[[Math.cos(a)*3,Math.sin(a)*3],[Math.cos(a)*8,Math.sin(a)*8]]),e.stroke()}break}case"sparkle-diamond":{kt(e,n,[[0,-7],[1.6,-1.6],[5.5,0],[1.6,1.6],[0,7],[-1.6,1.6],[-5.5,0],[-1.6,-1.6]],!0),e.fillStyle=Q.goldBody,e.fill(),e.lineWidth=1.8,e.stroke();break}case"drop-arc":{kt(e,n,Ws(6,9,-Math.PI*.7,Math.PI*.45)),e.stroke(),kt(e,n,[[Math.cos(Math.PI*.45)*6,Math.sin(Math.PI*.45)*6],[Math.cos(Math.PI*.45)*6-2.5,Math.sin(Math.PI*.45)*6+1.5]]),e.stroke();break}case"stack-tally":{for(let r=0;r<3;r++){const a=-3.5+r*3.5;kt(e,n,[[a,-4],[a,4]]),e.stroke()}kt(e,n,[[-6,4.5],[6,-4.5]]),e.stroke();break}case"loop-knot":{const r=[];for(let a=0;a<=26;a++){const o=a/26*Math.PI*2;r.push([Math.sin(o)*6.5,Math.sin(o)*Math.cos(o)*7])}kt(e,n,r,!0),e.stroke();break}}}const Xv=[[O.x-4,O.y-4,O.w+8,O.h+8],[G.x-4,G.y-4,G.w+8,G.h+8],[S.x+20,544,S.w-40,70],[z.x-6,z.y-8,z.w+12,z.h+36]];function Yv(e,t,n=null){const r=document.createElement("canvas");r.width=zn*e,r.height=Pr*e;const a=r.getContext("2d");if(a.setTransform(e,0,0,e,0,0),n){a.save(),De(a,S.x+3,S.y+3,S.w-6,S.h-6,S.r-3),a.clip();const u=S.w-6,g=S.h-6,x=u/g;let w=0,E=0,R=n.naturalWidth,C=n.naturalHeight;R/C>x?(R=C*x,w=(n.naturalWidth-R)/2):(C=R/x,E=(n.naturalHeight-C)/2),a.drawImage(n,w,E,R,C,S.x+3,S.y+3,u,g),a.fillStyle="rgba(242,238,228,0.16)",a.fillRect(S.x,O.y-8,S.w,O.h+16);for(const p of[113,541,620])a.globalAlpha=.18,a.fillStyle=Q.ink,a.fillRect(S.x+10,p,S.w-20,1),a.globalAlpha=.14,a.fillStyle="#ffffff",a.fillRect(S.x+10,p+1,S.w-20,1);a.globalAlpha=1;const D=a.createLinearGradient(0,S.y+S.h-42,0,S.y+S.h);D.addColorStop(0,"rgba(0,0,0,0)"),D.addColorStop(1,"rgba(0,0,0,0.2)"),a.fillStyle=D,a.fillRect(S.x,S.y+S.h-42,S.w,42),a.restore();const h=Go(777);for(const[p,f]of[[S.x+12,S.y+14],[S.x+S.w-12,S.y+14],[S.x+12,S.y+S.h-14],[S.x+S.w-12,S.y+S.h-14]])a.save(),a.translate(p,f),a.rotate(h()*Math.PI),a.globalAlpha=.55,a.strokeStyle=Q.ink,a.lineWidth=1.2,a.beginPath(),a.arc(0,0,2.6,0,Math.PI*2),a.stroke(),a.beginPath(),a.moveTo(-1.8,0),a.lineTo(1.8,0),a.stroke(),a.restore();return r}a.save(),De(a,S.x,S.y,S.w,S.h,S.r),a.clip();const o=(u,g)=>Xv.some(([x,w,E,R])=>u>=x&&u<=x+E&&g>=w&&g<=w+R),i=Go(4242);a.fillStyle=Q.ink;for(let u=0;u<420;u++){const g=S.x+i()*S.w,x=S.y+i()*S.h;if(o(g,x))continue;a.globalAlpha=.025+i()*.03;const w=.4+i()*.8;a.fillRect(g,x,w,w)}for(let u=0;u<46;u++){const g=S.x+i()*S.w,x=S.y+i()*S.h;o(g,x)||(a.globalAlpha=.03+i()*.03,a.beginPath(),a.arc(g,x,1+i()*1.4,0,Math.PI*2),a.fill())}a.globalAlpha=1;for(const u of[113,541,620])a.globalAlpha=.12,a.fillStyle=Q.ink,a.fillRect(S.x+10,u,S.w-20,1),a.globalAlpha=.18,a.fillStyle="#ffffff",a.fillRect(S.x+10,u+1,S.w-20,1);a.globalAlpha=1;const l=Go(777);for(const[u,g]of[[S.x+12,S.y+14],[S.x+S.w-12,S.y+14],[S.x+12,S.y+S.h-14],[S.x+S.w-12,S.y+S.h-14]])a.save(),a.translate(u,g),a.rotate(l()*Math.PI),a.globalAlpha=.45,a.strokeStyle=Q.ink,a.lineWidth=1.2,a.beginPath(),a.arc(0,0,2.6,0,Math.PI*2),a.stroke(),a.beginPath(),a.moveTo(-1.8,0),a.lineTo(1.8,0),a.stroke(),a.restore();a.globalAlpha=1,a.fillStyle="rgba(255,255,255,0.35)",a.fillRect(S.x+5,S.y+10,1.5,S.h-20);const d=a.createLinearGradient(0,S.y+S.h-42,0,S.y+S.h);return d.addColorStop(0,"rgba(0,0,0,0)"),d.addColorStop(1,"rgba(0,0,0,0.14)"),a.fillStyle=d,a.fillRect(S.x,S.y+S.h-42,S.w,42),a.restore(),Gv.forEach((u,g)=>{if(t&&u.band==="glassFlank")return;const x=Go(g*97+13);a.save(),a.translate(u.x,u.y),a.rotate(u.r*Math.PI/180),a.scale(u.s,u.s),a.globalAlpha=u.a,Kv(a,u.t,x),a.restore()}),r}const Uh={easy:{bodyTop:"#F2EEE4",bodyBottom:"#C9C2B0",bodyEdge:"#C2B8A6",muralSrc:"./skin/mural.png"},medium:{bodyTop:"#c3ccd8",bodyBottom:"#8d99a8",bodyEdge:"#768494",muralSrc:"./skin/mural-storm.png"},hard:{bodyTop:"#33373f",bodyBottom:"#1a1d23",bodyEdge:"#454a54",muralSrc:"./skin/mural-obsidian.png"}},Us=e=>e<.5?2*e*e:1-(-2*e+2)**2/2,Qv=e=>1+(1.70158+1)*(e-1)**3+1.70158*(e-1)**2,Ko=e=>e<0?0:e>1?1:e;function De(e,t,n,r,a,o){e.beginPath(),e.moveTo(t+o,n),e.arcTo(t+r,n,t+r,n+a,o),e.arcTo(t+r,n+a,t,n+a,o),e.arcTo(t,n+a,t,n,o),e.arcTo(t,n,t+r,n,o),e.closePath()}function Cr(e,t,n,r,a=1,o=1,i=0,l=1,d=0,u=null){e.save(),e.translate(t,n),e.rotate(i),e.scale(a,o),e.globalAlpha=l,d>0&&(e.shadowColor=Q.goldBody,e.shadowBlur=18*d);const g=r==="gold"?Q.goldEdge:Q.packEdge;if(u){const C=Tt*1.14,D=C*(u.naturalWidth/u.naturalHeight);e.drawImage(u,-D/2,-C/2,D,C),e.restore();return}const x=r==="gold"?Q.goldBody:Q.packBody,w=r==="gold"?Q.goldEmblem:Q.packEmblem,E=e.createLinearGradient(0,-Tt/2,0,Tt/2);E.addColorStop(0,x),E.addColorStop(1,g),De(e,-Tr/2,-Tt/2,Tr,Tt,7),e.fillStyle=E,e.fill(),e.lineWidth=3,e.strokeStyle=Q.ink,e.stroke(),e.lineWidth=1.5,e.strokeStyle=g,e.stroke(),e.fillStyle="rgba(255,255,255,0.18)",e.fillRect(-Tr/2+3,-Tt/2+3,Tr-6,4),e.fillRect(-Tr/2+3,Tt/2-7,Tr-6,4),e.beginPath();const R=11;for(let C=0;C<6;C++){const D=Math.PI/3*C-Math.PI/6,h=Math.cos(D)*R,p=Math.sin(D)*R+2;C===0?e.moveTo(h,p):e.lineTo(h,p)}e.closePath(),e.lineWidth=3.5,e.strokeStyle=Q.ink,e.stroke(),e.lineWidth=2.5,e.strokeStyle=w,e.stroke(),e.restore()}function qv({phaseKind:e,dispensed:t,packCount:n,reducedMotion:r,tier:a,backdrop:o=!1,slotOrder:i,selectedSlots:l,onToggleSlot:d,slotSelectEnabled:u=!1,ledColor:g=Q.neon,marqueeHold:x=!1}){const w=k.useRef(null),E=k.useRef(i);E.current=i;const R=k.useRef({phaseKind:e,packCount:n,reducedMotion:r,tier:a,backdrop:o,marqueeHold:x});R.current={phaseKind:e,packCount:n,reducedMotion:r,tier:a,backdrop:o,marqueeHold:x};const C=k.useRef(null),D=k.useRef([]),h=k.useRef(0),p=k.useRef(0),f=k.useRef(new Set);k.useEffect(()=>{var s;if(t.length===0){D.current=[],h.current=0,f.current=new Set;return}const y=performance.now();for(let T=h.current;T<t.length;T++){const A=t[T],$=(s=E.current)==null?void 0:s[A.packIndex],P=$!=null?$%Dr:A.packIndex%Dr;D.current.push({startedAt:y,cls:A.cls,slot:P}),f.current.add(P)}h.current=t.length},[t]),k.useEffect(()=>{const y=w.current;if(!y)return;const s=y.getContext("2d");if(!s)return;const T=Math.min(2,Math.max(window.devicePixelRatio||1,Fv));y.width=zn*T,y.height=Pr*T;const A=window.matchMedia("(max-width: 480px)").matches,$=new Map,P=new Map;for(const I of["easy","medium","hard"]){const K=new Image;K.onload=()=>{P.delete(I)},K.src=Uh[I].muralSrc,$.set(I,K)}const B=I=>{let K=P.get(I);if(!K){const Te=$.get(I);K=Yv(T,A,Te&&Te.complete&&Te.naturalWidth>0?Te:null),P.set(I,K)}return K},ge={easy:"./skin/pack-standard-cut.png",medium:"./skin/pack-storm-cut.png",hard:"./skin/pack-obsidian-cut.png"},ie=new Map;for(const I of["easy","medium","hard"]){const K=new Image;K.src=ge[I],ie.set(I,K)}const Se=new Image;Se.src="./skin/pack-gold-cut.png";let st=!1;const lt=new Image;lt.onload=()=>{st=!0},lt.src="./skin/swoobz-logo.svg";const xt=I=>I.complete&&I.naturalWidth>0?I:null;let _=0,H=0;const W=I=>{_=requestAnimationFrame(W);const{phaseKind:K,packCount:Te,reducedMotion:se,tier:Le,backdrop:Z,marqueeHold:wt}=R.current;if(H++,Z&&H>1&&H%24!==0)return;const Ue=Uh[Le],Me=Q.neon,Ot=se||Z;s.setTransform(T,0,0,T,0,0),s.clearRect(0,0,zn,Pr);const qe=Ot?.5:.5+.5*Math.sin(I/1e3*2*Math.PI*.05);s.save(),s.fillStyle=Q.floorShadow,s.beginPath(),s.ellipse(zn/2,S.y+S.h+16,S.w/2,16,0,0,Math.PI*2),s.fill(),s.restore(),s.save(),s.shadowColor="rgba(0,0,0,0.5)",s.shadowBlur=26,s.shadowOffsetY=14,s.fillStyle="rgba(6,8,11,0.9)",De(s,S.x,S.y,S.w,S.h,S.r),s.fill(),s.restore();const pn=s.createLinearGradient(0,S.y,0,S.y+S.h);if(pn.addColorStop(0,Ue.bodyTop),pn.addColorStop(1,Ue.bodyBottom),De(s,S.x,S.y,S.w,S.h,S.r),s.fillStyle=pn,s.fill(),s.lineWidth=3.5,s.strokeStyle=Q.ink,s.stroke(),s.lineWidth=2,s.strokeStyle=Ue.bodyEdge,s.stroke(),s.fillStyle="rgba(0,0,0,0.07)",s.fillRect(S.x+S.w-14,S.y+8,8,S.h-16),s.drawImage(B(Le),0,0,zn,Pr),De(s,G.x,G.y,G.w,G.h,10),s.fillStyle=Q.headerBg,s.fill(),s.save(),De(s,G.x,G.y,G.w,G.h,10),s.lineWidth=2,s.globalAlpha=.5,s.strokeStyle=Q.ink,s.stroke(),s.globalAlpha=.06+.12*qe,s.lineWidth=10,s.strokeStyle=Me,s.stroke(),s.globalAlpha=.75+.15*qe,s.lineWidth=2,s.stroke(),s.restore(),s.save(),s.fillStyle=Me,s.shadowColor=Me,s.shadowBlur=6,s.beginPath(),s.arc(G.x+10,G.y+G.h-6,3,0,Math.PI*2),s.arc(G.x+G.w-10,G.y+G.h-6,3,0,Math.PI*2),s.fill(),s.restore(),s.fillStyle=Q.bodyEdge,s.fillRect(G.x+G.w*.28-4,G.y+G.h-3,8,4),s.fillRect(G.x+G.w*.72-4,G.y+G.h-3,8,4),st){s.save(),De(s,G.x+8,G.y+6,G.w-16,G.h-12,8),s.clip(),s.shadowColor=Me,s.shadowBlur=5+5*qe;const V=js*Bv,X=G.y+(G.h-js)/2;if(s.drawImage(lt,G.x+(G.w-V)/2,X,V,js),!Ot&&!wt){C.current===null&&(C.current=I);const et=G.w+Vo,Ve=(I-C.current)/1e3*Wv%et,j=G.x-Vo+Ve,xe=s.createLinearGradient(j,0,j+Vo,0);xe.addColorStop(0,"rgba(255,255,255,0)"),xe.addColorStop(.5,`rgba(255,255,255,${Uv})`),xe.addColorStop(1,"rgba(255,255,255,0)"),s.globalCompositeOperation="lighter",s.shadowBlur=0,s.fillStyle=xe,s.fillRect(j,G.y+6,Vo,G.h-12),s.globalCompositeOperation="source-over"}else C.current=null;s.restore()}else s.save(),s.font='700 30px "Geist Mono", monospace',s.textAlign="center",s.textBaseline="middle",s.shadowColor=Me,s.shadowBlur=10+10*qe,s.fillStyle=Me,s.fillText("A U T O M A T",G.x+G.w/2,G.y+G.h/2+1),s.restore();s.save(),s.globalAlpha=.55+.35*qe,s.fillStyle=Me,s.fillRect(G.x+24,G.y+G.h-8,G.w-48,2),s.restore(),De(s,O.x,O.y,O.w,O.h,12),s.fillStyle=Q.glassBg,s.fill(),s.lineWidth=3.5,s.strokeStyle=Q.ink,s.stroke(),s.lineWidth=2,s.strokeStyle=Q.glassEdge,s.stroke(),s.save(),De(s,O.x,O.y,O.w,O.h,12),s.clip();const rr=s.createLinearGradient(0,O.y,0,O.y+90);rr.addColorStop(0,`rgba(0,240,255,${.06+.04*qe})`),rr.addColorStop(1,"rgba(0,240,255,0)"),s.fillStyle=rr,s.fillRect(O.x,O.y,O.w,90);const Vt=f.current,Ln=E.current,nn=new Set;for(let V=0;V<Math.min(Te,Hv);V++){const X=Ln==null?void 0:Ln[V];nn.add(X!=null?X%Dr:V)}for(let V=0;V<Dr;V++){const X=Math.floor(V/5),et=V%5,Ve=Mr[et],j=Ir[X]-Tt/2-4;if(Vt.has(V))continue;const xe=nn.has(V);Cr(s,Ve,j,"standard",1,1,0,(K==="ready"||K==="vending")&&xe?1:.4,0,xt(ie.get(Le)))}for(const V of Ir){s.fillStyle=Q.shelf,s.fillRect(O.x+6,V-4,O.w-12,5),s.fillStyle="rgba(0,0,0,0.25)",s.fillRect(O.x+6,V+1,O.w-12,3),s.save(),s.globalAlpha=.5,s.fillStyle=Q.ink,s.fillRect(O.x+6,V-5,O.w-12,1),s.restore();for(const X of Mr){const et=D.current.find(_e=>Mr[_e.slot%5]===X&&Ir[Math.floor(_e.slot/5)]===V&&I-_e.startedAt<vn),j=(et?Us(Ko((I-et.startedAt)/vn)):0)*Math.PI*4,xe=V-Tt/2-4;s.save();const yt=(_e,dt,an,kr,gn,he)=>{const tt=-Math.PI*.35+j+he;s.beginPath(),s.ellipse(X+an,xe+kr,_e,dt,0,tt,tt+Math.PI*1.4),s.strokeStyle=Q.ink,s.globalAlpha=.5*gn,s.lineWidth=4,s.stroke(),s.globalAlpha=gn,s.strokeStyle=Q.coil,s.lineWidth=2.5,s.stroke()};yt(22,20,1.5,-3,.55,.5),yt(26,24,0,2,1,0);const we=-Math.PI*.35+j+Math.PI*1.4,mn=X+Math.cos(we)*26,rn=xe+2+Math.sin(we)*24;s.globalAlpha=1,s.beginPath(),s.arc(mn,rn,3,0,Math.PI*2),s.fillStyle="#e8ecf1",s.fill(),s.lineWidth=1.5,s.strokeStyle=Q.ink,s.stroke(),s.restore()}}const fn=Ot?O.x+O.w*.3:O.x+I/90%(O.w*1.6)-O.w*.3,Ze=s.createLinearGradient(fn,O.y,fn+90,O.y+O.h);Ze.addColorStop(0,"rgba(255,255,255,0)"),Ze.addColorStop(.5,"rgba(255,255,255,0.05)"),Ze.addColorStop(1,"rgba(255,255,255,0)"),s.fillStyle=Ze,s.fillRect(O.x,O.y,O.w,O.h);const Gt=s.createLinearGradient(0,O.y+O.h-46,0,O.y+O.h);Gt.addColorStop(0,"rgba(0,0,0,0)"),Gt.addColorStop(1,"rgba(0,0,0,0.28)"),s.fillStyle=Gt,s.fillRect(O.x,O.y+O.h-46,O.w,46),s.restore(),s.save(),s.strokeStyle="rgba(255,255,255,0.35)",s.lineWidth=1.5,s.beginPath(),s.moveTo(O.x+14,O.y+2),s.lineTo(O.x+O.w-14,O.y+2),s.stroke(),s.beginPath(),s.moveTo(O.x+2,O.y+12),s.lineTo(O.x+2,O.y+72),s.stroke();const Pt=s.createLinearGradient(O.x,O.y,O.x+64,O.y+96);Pt.addColorStop(0,"rgba(255,255,255,0.14)"),Pt.addColorStop(1,"rgba(255,255,255,0)"),s.fillStyle=Pt,s.beginPath(),s.moveTo(O.x+4,O.y+4),s.lineTo(O.x+62,O.y+4),s.lineTo(O.x+4,O.y+92),s.closePath(),s.fill(),s.restore(),s.save(),De(s,S.x+24,548,S.w-48,62,10),s.fillStyle="#14171d",s.fill(),s.lineWidth=2.5,s.strokeStyle=Q.ink,s.stroke(),s.lineWidth=1,s.strokeStyle="rgba(255,255,255,0.14)",s.beginPath(),s.moveTo(S.x+32,550),s.lineTo(S.x+S.w-34,550),s.stroke();for(const[V,X]of[[S.x+32,556],[S.x+S.w-32,556],[S.x+32,602],[S.x+S.w-32,602]])s.beginPath(),s.arc(V,X,2,0,Math.PI*2),s.fillStyle="#0a0c10",s.fill(),s.lineWidth=.8,s.strokeStyle="rgba(255,255,255,0.22)",s.stroke();s.fillStyle="#39404a",De(s,S.x+S.w-96,562,44,34,6),s.fill(),s.fillStyle="#0a0c10",s.fillRect(S.x+S.w-79,568,10,22),s.font='600 12px "Geist Mono", monospace',s.textAlign="left",s.textBaseline="middle",s.fillStyle="rgba(240,181,66,0.92)",s.fillText(`MULTIPLIER PACKS · 1-IN-${fr[Le]} VENDS GOLD`,S.x+40,579),s.restore(),s.save(),De(s,z.x,z.y,z.w,z.h,10);const On=s.createLinearGradient(0,z.y,0,z.y+z.h);On.addColorStop(0,"#3a3f47"),On.addColorStop(.35,"#efe9dc"),On.addColorStop(1,"#cfc8b8"),s.fillStyle=On,s.fill(),s.clip(),s.fillStyle="rgba(0,0,0,0.35)",s.fillRect(z.x,z.y,z.w,10);const Y=s.createLinearGradient(z.x,0,z.x+26,0);Y.addColorStop(0,"rgba(0,0,0,0.22)"),Y.addColorStop(1,"rgba(0,0,0,0)"),s.fillStyle=Y,s.fillRect(z.x,z.y,26,z.h);const Ce=s.createLinearGradient(z.x+z.w-26,0,z.x+z.w,0);Ce.addColorStop(0,"rgba(0,0,0,0)"),Ce.addColorStop(1,"rgba(0,0,0,0.22)"),s.fillStyle=Ce,s.fillRect(z.x+z.w-26,z.y,26,z.h),s.restore();for(const V of D.current){const X=I-V.startedAt,et=V.slot%5,Ve=Math.floor(V.slot/5),j=Mr[et],xe=Ir[Ve]-Tt/2-4,yt=z.x+z.w/2,we=Wh[V.slot%Wh.length],mn=yt+we.dx,rn=z.y+z.h/2+we.dy,_e=we.rot*Math.PI/180,dt=V.cls==="gold"?.85:0,an=xt(V.cls==="gold"?Se:ie.get(Le)),kr=()=>{s.save(),De(s,O.x+2,O.y+2,O.w-4,O.h-4,10),s.clip()},gn=()=>{s.save(),De(s,z.x+2,z.y+2,z.w-4,z.h-4,8),s.clip()};if(se){const he=Ko(X/Vv);gn(),Cr(s,mn,rn,V.cls,1,1,_e,he,dt*he,an),s.restore();continue}if(X<vn){const he=Us(X/vn);kr(),Cr(s,j,xe+he*6,V.cls,1+he*.03,1+he*.03,he*.06,1,dt,an),s.restore()}else if(X<vn+za){const he=Ko((X-vn)/za),tt=he*he,Ge=O.y+O.h+Tt,ct=xe+6+(Ge-xe-6)*tt;kr(),Cr(s,j,ct,V.cls,1,1,.05+he*.16,1,dt,an),s.restore()}else if(!(X<vn+za+ed))if(X<Bs){const he=Ko((X-vn-za-ed)/d0),tt=he*he,Ge=z.y-Tt/2+6,ct=Ge+(rn-Ge)*tt;p.current<.05&&(p.current=1),gn(),Cr(s,mn,ct,V.cls,1,1,_e*Us(he),1,dt,an),s.restore()}else{const he=X-Bs;let tt=1,Ge=1;if(he<Ta){const ct=he/Ta;tt=1+.12*(1-Math.abs(ct*2-1)),Ge=1-.16*(1-Math.abs(ct*2-1))}else if(he<Ta+Hs){const ct=Qv((he-Ta)/Hs);tt=1.04-.04*ct,Ge=.94+.06*ct}gn(),Cr(s,mn,rn,V.cls,tt,Ge,_e,1,dt,an),s.restore()}}const U=D.current.some(V=>{if(V.cls!=="gold")return!1;const X=I-V.startedAt-Bs;return X>=0&&X<=Ta+Hs}),re=p.current;re>.01&&(p.current=se?0:re*.86),s.save(),De(s,z.x-2,z.y-4,z.w+4,z.h+8,10),s.clip(),s.translate(z.x+z.w/2,z.y+2),s.rotate(-re*.28),s.fillStyle=Q.flapTop,s.fillRect(-220/2+4,0,z.w-8,6),s.fillStyle=Q.flapBottom,s.fillRect(-220/2+4,6,z.w-8,4),s.strokeStyle=Q.ink,s.lineWidth=1.5,s.strokeRect(-220/2+4,0,z.w-8,10),s.strokeStyle="rgba(255,255,255,0.5)",s.lineWidth=1,s.beginPath(),s.moveTo(-220/2+6,1),s.lineTo(z.w/2-6,1),s.stroke(),s.restore(),De(s,z.x,z.y,z.w,z.h,10),s.lineWidth=4.5,s.strokeStyle=Q.ink,s.stroke(),s.lineWidth=3,s.strokeStyle=U?Q.goldBody:Q.trayLip,s.stroke(),s.save();const ve=128,Re=z.x+z.w/2-ve/2,Je=z.y+z.h+7;De(s,Re,Je,ve,17,4),s.fillStyle="#14171d",s.fill(),s.strokeStyle=Q.ink,s.lineWidth=1.5,s.stroke(),s.beginPath(),s.arc(Re+6,Je+8.5,1.5,0,Math.PI*2),s.arc(Re+ve-6,Je+8.5,1.5,0,Math.PI*2),s.fillStyle="#0a0c10",s.fill(),s.lineWidth=.8,s.strokeStyle="rgba(255,255,255,0.22)",s.stroke(),s.font='600 11px "Geist Mono", monospace',s.fillStyle="#98a1b3",s.textAlign="center",s.textBaseline="middle",s.fillText("TAKE YOUR PACKS",z.x+z.w/2,Je+9),s.restore()};return _=requestAnimationFrame(W),()=>cancelAnimationFrame(_)},[]);const m=d?c.jsxs("div",{"aria-hidden":!1,style:{position:"absolute",inset:0,pointerEvents:"none",zIndex:4},children:[c.jsx("style",{children:`
        @keyframes vendSlotBloom {
          0%   { opacity: 0.95; transform: scale(1.55); }
          100% { opacity: 0;    transform: scale(1); }
        }
        .vend-slot-bloom { animation: vendSlotBloom ${jv}ms ease-out both; }
        @keyframes vendSlotBreathe {
          0%   { opacity: 0.55; }
          50%  { opacity: 1; }
          100% { opacity: 0.55; }
        }
        .vend-slot-glow { animation: vendSlotBreathe ${Bh}ms ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) {
          .vend-slot-bloom { animation: none; opacity: 0; }
          .vend-slot-glow { animation: none; opacity: 0.85; }
        }
        .vend-slot-cell:hover:not(:disabled) .vend-slot-tag,
        .vend-slot-cell:focus-visible .vend-slot-tag { color: #e8ecf1; }
      `}),Array.from({length:Dr},(y,s)=>{const T=Math.floor(s/5),A=s%5,$=Mr[A],P=Ir[T]-Tt/2-4,B=u&&!!(l!=null&&l.includes(s)),ge=(l==null?void 0:l.indexOf(s))??-1;return c.jsxs("button",{type:"button",className:"vend-slot-cell","aria-label":`Select slot ${Jl(s)}`,"aria-pressed":B,disabled:!u,onClick:()=>d(s),style:{position:"absolute",left:`${($-Hh/2)/zn*100}%`,top:`${(P-jh/2)/Pr*100}%`,width:`${Hh/zn*100}%`,height:`${jh/Pr*100}%`,padding:0,margin:0,border:`1px solid ${B?g:"rgba(255,255,255,0.10)"}`,borderRadius:9,background:B?`${g}1f`:"transparent",cursor:u?"pointer":"default",pointerEvents:u?"auto":"none",touchAction:"manipulation",transition:"border-color 110ms ease, background 110ms ease"},children:[B&&c.jsx("span",{"aria-hidden":!0,className:"vend-slot-glow",style:{position:"absolute",inset:0,borderRadius:9,boxShadow:`0 0 14px 1px ${g}, inset 0 0 10px ${g}55`,pointerEvents:"none",animationDelay:`-${Date.now()%Bh}ms`}}),B&&c.jsx("span",{"aria-hidden":!0,className:"vend-slot-bloom",style:{position:"absolute",inset:-2,borderRadius:11,border:`2px solid ${g}`,boxShadow:`0 0 18px 4px ${g}`,pointerEvents:"none"}},`bloom-${ge}`),c.jsx("span",{className:"vend-slot-tag",style:{position:"absolute",top:3,left:4,fontFamily:'"Geist Mono", ui-monospace, monospace',fontSize:10,fontWeight:700,letterSpacing:"0.04em",color:B?g:"#9aa3b2",background:"rgba(6,8,12,0.62)",borderRadius:4,padding:"1px 4px",lineHeight:1.2,pointerEvents:"none"},children:Jl(s)})]},s)})]}):null;return c.jsxs("div",{style:{position:"relative",width:"100%",maxWidth:Zl,margin:"0 auto"},children:[c.jsx("canvas",{ref:w,role:"img","aria-label":"AUTOMAT vending machine dispensing multiplier packs",style:{width:"100%",maxWidth:Zl,height:"auto",display:"block"}}),m]})}let ze=null;const Zv=2600,Jv=45,ex=190,tx=70,nx=130,Vh=.16,c0=340,h0=210,u0=.05,p0=150,f0=55,m0=120,g0=.14,td=.2,Vs=[1318.5,1661.2,1975.5],rx=.07,ax=340,ox=.075,ix=1900,sx=50,Gh=660,lx=260,Kh=.09,dx=1480,cx=9,hx=26,ux=.05,px=3050,fx=.75,mx=230,gx=.1,vx=1250,xx=.9,wx=170,yx=.065,bx=.07,kx=124,Ex=48,Sx=155,Tx=.105,Cx=320,Rx=2,_x=34,Nx=.05,Gs=[880,1174.7],Ax=.055,Lx=185,Ox=.05,Px=880,Ix=3,Mx=70,Dx=.07,$x=300,zx=215,Fx=190,Hx=.055,jx=.05;function Bx(){if(!ze)try{const e=window.AudioContext||window.webkitAudioContext;ze=new e}catch{ze=null}ze&&ze.state==="suspended"&&ze.resume(),Ux()}function Wx(e,t){const n=Math.max(1,Math.floor(e.sampleRate*t)),r=e.createBuffer(1,n,e.sampleRate),a=r.getChannelData(0);for(let o=0;o<n;o++)a[o]=Math.random()*2-1;return r}function Nn(e,t,n,r,a=0){if(!ze)return;const o=ze.currentTime+a,i=r/1e3,l=ze.createBufferSource();l.buffer=Wx(ze,i+.01);const d=ze.createBiquadFilter();d.type="bandpass",d.frequency.value=e,d.Q.value=t;const u=ze.createGain();u.gain.setValueAtTime(n,o),u.gain.exponentialRampToValueAtTime(1e-4,o+i),l.connect(d),d.connect(u),u.connect(ze.destination),l.start(o),l.stop(o+i+.01)}function Jn(e,t,n,r,a=0,o="sine"){if(!ze)return;const i=ze.currentTime+a,l=r/1e3,d=ze.createOscillator();d.type=o,d.frequency.setValueAtTime(e,i),t!==e&&d.frequency.exponentialRampToValueAtTime(Math.max(20,t),i+l);const u=ze.createGain();u.gain.setValueAtTime(n,i),u.gain.exponentialRampToValueAtTime(1e-4,i+l),d.connect(u),u.connect(ze.destination),d.start(i),d.stop(i+l+.01)}function Ux(){Nn(Zv,6,Vh,Jv),Jn(ex,tx,Vh,nx,.05)}function Ks(){Nn(c0,1.4,u0,h0),Jn(p0,f0,g0,m0,td)}function pi(){Nn(c0,1.4,u0,h0),Jn(p0,f0,g0,m0,td);for(let e=0;e<Vs.length;e++)Jn(Vs[e],Vs[e],ox,ax,td+.1+e*rx,"triangle")}function Vx(){Nn(ix,5,Kh,sx),Jn(Gh,Gh,Kh,lx,.06,"triangle")}function Gx(){Nn(dx,cx,ux,hx)}function Kx(){Nn(px,fx,gx,mx),Nn(vx,xx,yx,wx,bx)}function Xx(){Nn(Cx,Rx,Nx,_x),Jn(kx,Ex,Tx,Sx,.02)}function Yx(){for(let e=0;e<Gs.length;e++)Jn(Gs[e],Gs[e],Ox,Lx,e*Ax,"triangle")}function Qx(){Nn(Px,Ix,Dx,Mx),Jn($x,zx,Hx,Fx,jx)}const Fa={easy:"EASY · TIDE",medium:"MEDIUM · STORM",hard:"HARD · OBSIDIAN"},qx=1000000000n,Zx=1000000n,Xh=100000n,Jx=20,v0=820,e1=1e3,Yh=700;function Qh(){return{phase:{kind:"ready"},balanceLamports:qx,selectedTier:Bi,committedTier:Bi,wagerPerPackLamports:Zx,packCount:3,committedSeedHashHex:null,dispensed:[],trayLamports:0n,revealPace:"staggered",history:[]}}function Xo(e){let t="";for(let n=0;n<e.length;n++)t+=e[n].toString(16).padStart(2,"0");return t}async function x0(e){const t=e.reduce((a,o)=>a+o.length,0),n=new Uint8Array(t);let r=0;for(const a of e)n.set(a,r),r+=a.length;return new Uint8Array(await crypto.subtle.digest("SHA-256",n))}function nd(e){const t=new Uint8Array(8);let n=e;for(let r=0;r<8;r++)t[r]=Number(n&0xffn),n>>=8n;return t}const qh=1n<<64n,t1=qh-qh%Ct;async function w0(e,t,n=Bi){const r=new TextEncoder().encode(`VENDPACK:${n}`);for(let a=0n;;a++){const o=await x0([e,r,nd(BigInt(t)),nd(a)]);let i=0n;for(let l=0;l<8;l++)i|=BigInt(o[l])<<BigInt(8*l);if(i<t1)return i%Ct}}async function n1(e,t,n,r){const a=crypto.getRandomValues(new Uint8Array(32)),o=await x0([a]),i=[];for(let l=0;l<t;l++){const d=await w0(a,l,r),u=$a(d,r);i.push({packIndex:l,roll:d,prizeId:u.id,cls:u.cls,multiplierBps:u.multiplierBps,payoutLamports:wo(n,u.multiplierBps)})}return{serverSeed:a,serverSeedHash:o,roundId:e,packs:i}}function r1(e,t){return e.phase.kind==="vending"||e.selectedTier===t?e:{...e,selectedTier:t}}function a1(e,t){if(e.phase.kind==="vending")return e;let n=t;return n<Xh&&(n=Xh),n>e.balanceLamports&&(n=e.balanceLamports),n===e.wagerPerPackLamports?e:{...e,wagerPerPackLamports:n}}function o1(e,t){if(e.phase.kind==="vending"||!Number.isInteger(t))return e;const n=Math.min(dn,Math.max(ji,t));return n===e.packCount?e:{...e,packCount:n}}function i1(){const[e,t]=k.useState(Qh),n=k.useRef(null),r=k.useRef(1n),a=k.useRef(e);k.useEffect(()=>{a.current=e},[e]);const o=k.useCallback(h=>{t(p=>r1(p,h))},[]),i=k.useCallback(h=>{t(p=>a1(p,h))},[]),l=k.useCallback(h=>{t(p=>o1(p,h))},[]),d=k.useCallback(()=>{t(h=>h.phase.kind!=="vending"?{...h,revealPace:h.revealPace==="staggered"?"instant":"staggered"}:h)},[]),u=k.useCallback(()=>{const h=n.current;if(!h)return;const p=a.current;if(p.phase.kind!=="vending")return;const f=p.wagerPerPackLamports*BigInt(h.packs.length);let m=0n,y=0;for(const T of h.packs)m+=T.payoutLamports,T.cls==="gold"&&y++;const s={won:m>0n,tier:p.committedTier,tierLabel:Fa[p.committedTier],wagerPerPackLamports:p.wagerPerPackLamports,packCount:h.packs.length,totalWagerLamports:f,totalPayoutLamports:m,aggregateBps:$v(f,m),goldCount:y,packs:h.packs.map(T=>({...T})),serverSeedHex:Xo(h.serverSeed),serverSeedHashHex:Xo(h.serverSeedHash),roundIdHex:Xo(nd(h.roundId))};Vx(),t(T=>({...T,phase:{kind:"settled",outcome:s},balanceLamports:T.balanceLamports+m,history:[{packCount:s.packCount,totalWagerLamports:f,totalPayoutLamports:m,aggregateBps:s.aggregateBps,goldCount:y,won:s.won},...T.history].slice(0,Jx)}))},[]),g=k.useCallback(async()=>{const h=a.current;if(h.phase.kind!=="ready"||h.packCount<ji||h.packCount>dn)return;const p=h.wagerPerPackLamports*BigInt(h.packCount);if(p<=0n||p>h.balanceLamports)return;Bx();const f=r.current;r.current=f+1n;const m=h.selectedTier,y=await n1(f,h.packCount,h.wagerPerPackLamports,m);n.current=y,t(s=>({...s,phase:{kind:"vending"},balanceLamports:s.balanceLamports-p,committedTier:m,committedSeedHashHex:Xo(y.serverSeedHash),dispensed:[],trayLamports:0n}))},[]),x=k.useCallback(()=>{const h=n.current,p=a.current;if(!h||p.phase.kind!=="vending"||p.dispensed.length>=h.packs.length)return;let f=0n;for(const y of h.packs)f+=y.payoutLamports;h.packs.slice(p.dispensed.length).some(y=>y.cls==="gold")?pi():Ks(),t(y=>y.phase.kind==="vending"?{...y,dispensed:h.packs.map(s=>({...s})),trayLamports:f}:y),setTimeout(()=>u(),Yh)},[u]),w=k.useCallback(()=>{t(h=>h.phase.kind==="settled"?{...h,phase:{kind:"ready"},dispensed:[],trayLamports:0n}:h),n.current=null},[]),E=k.useCallback(()=>{n.current=null,t(Qh())},[]);k.useEffect(()=>{if(e.phase.kind!=="vending")return;const h=n.current;if(!h)return;if(e.revealPace==="instant"){let f=0n;for(const y of h.packs)f+=y.payoutLamports;h.packs.some(y=>y.cls==="gold")?pi():Ks(),t(y=>y.phase.kind==="vending"?{...y,dispensed:h.packs.map(s=>({...s})),trayLamports:f}:y);const m=setTimeout(()=>u(),Yh);return()=>clearTimeout(m)}const p=setInterval(()=>{const f=a.current;if(f.phase.kind!=="vending"){clearInterval(p);return}const m=f.dispensed.length;if(m>=h.packs.length){clearInterval(p);return}const y=h.packs[m];y.cls==="gold"?pi():Ks(),t(s=>s.phase.kind==="vending"?{...s,dispensed:[...s.dispensed,{...y}],trayLamports:s.trayLamports+y.payoutLamports}:s),m+1>=h.packs.length&&(clearInterval(p),setTimeout(()=>u(),e1))},v0);return()=>clearInterval(p)},[e.phase.kind,u]);const R=e.wagerPerPackLamports*BigInt(e.packCount),C=BigInt(e.packCount)*wo(e.wagerPerPackLamports,jt[e.selectedTier]),D=e.phase.kind==="ready"&&e.packCount>=ji&&e.packCount<=dn&&R>0n&&R<=e.balanceLamports;return k.useMemo(()=>({state:e,canVend:D,totalCostLamports:R,maxWinLamports:C,setTier:o,setWager:i,setPackCount:l,toggleRevealPace:d,vendPacks:g,skipReveal:x,acknowledgeSettlement:w,closeSession:E}),[e,D,R,C,o,i,l,d,g,x,w,E])}const b={room:"#07090d",ink:"rgba(13, 15, 21, 0.95)",cardEdge:"rgba(122, 134, 152, 0.22)",text:"#e8ecf1",dim:"#9aa3b2",dimLift:"#b7c1d0",faint:"#5c6675",cyan:"#00F0FF",cyanDim:"rgba(0, 240, 255, 0.14)",gold:"#f0b542",goldDim:"rgba(240, 181, 66, 0.14)",mono:'"Geist Mono", ui-monospace, monospace',sans:'"Geist", system-ui, sans-serif',cream:"#EAE3D0",creamHi:"#F6F1E2",creamLo:"#CFC5A9",creamDeep:"#B9AE92",inkLine:"#17191c",inkText:"#1a1d21",inkSoft:"#4a4f57",well:"#0E1116",amber:"#FFB63A",amberGlow:"rgba(255, 182, 58, 0.40)"},rd=[100000n,250000n,500000n,1000000n,2000000n,5000000n,10000000n],Zh=rd[0],Jh=10000n;function s1(e){const t=e.trim().replace(",",".");if(t===""||!/^\d*\.?\d*$/.test(t)||!/\d/.test(t))return null;const[n,r=""]=t.split("."),a=`${n||"0"}${(r+"000000").slice(0,6)}`;let o;try{o=BigInt(a)}catch{return null}return o=o/Jh*Jh,o<Zh&&(o=Zh),o}const eu={flex:1,minHeight:44,fontFamily:'"Geist Mono", ui-monospace, monospace',fontWeight:700,fontSize:15,letterSpacing:"0.06em",textAlign:"center",color:b.amber,textShadow:`0 0 7px ${b.amberGlow}`,border:"1.5px solid var(--sk-line)",borderRadius:8,boxShadow:"inset 0 2px 5px rgba(0,0,0,0.75), inset 0 -1px 0 rgba(255,255,255,0.05), 0 0 0 1px var(--sk-deep)",padding:"0 10px",cursor:"pointer",touchAction:"manipulation",colorScheme:"dark"},l1={background:b.well,color:b.amber,fontFamily:b.mono,fontWeight:600},d1="cover",c1="center bottom",h1=1.05,u1=1,p1=.42,f1=.26,Yo=2,Ha=4,Qo=Ha/100,Wi={wide:{src:"./room-templates/t12-ink-canteen-wide.png",aspect:2752/1536,alcove:{left:.3216,right:.6021,top:.2546,floor:.724},fill:.94},portrait:{src:"./room-templates/t12-ink-canteen-portrait.png",aspect:1536/2752,alcove:{left:.2441,right:.7969,top:.2769,floor:.6973},fill:.95}},ke={left:42/520,top:18/760,width:436/520,height:700/760},y0=500,qa=1700,b0=1200,tu=qa+b0,nu=400,m1=340,Ca=40,g1=.62,Za=[{t:0,v:0},{t:y0,v:0},{t:800,v:.4},{t:1100,v:.15},{t:1400,v:.55},{t:1550,v:.85},{t:qa,v:1}],ad=.45,ru=300;(()=>{let e=0,t=-1/0;for(let n=1;n<Za.length;n++){const r=Za[n-1],a=Za[n],o=a.v-r.v;if(Math.abs(o)>ad+1e-9)throw new Error(`OPEN_TL_CURVE: segment ${r.t}->${a.t}ms moves ${o.toFixed(2)}, over the ${ad} flicker ceiling`);const i=Math.sign(o);if(i!==0&&e!==0&&i!==e){if(r.t-t<ru)throw new Error(`OPEN_TL_CURVE: brightness reversals at ${t}ms and ${r.t}ms are under ${ru}ms apart`);t=r.t}i!==0&&(e=i)}})();const v1=50,x1=1200,w1=["./skin/mural.png","./skin/mural-storm.png","./skin/mural-obsidian.png","./skin/pack-standard-cut.png","./skin/pack-storm-cut.png","./skin/pack-obsidian-cut.png","./skin/pack-gold-cut.png","./skin/swoobz-logo.svg"];function y1(e){if(typeof Image>"u")return Promise.resolve();const t=new Image;return t.src=e,typeof t.decode=="function"?t.decode().catch(()=>{}):Promise.resolve()}const b1=typeof window>"u"?Promise.resolve():Promise.all([Wi.wide.src,Wi.portrait.src,...w1].map(y1)),k1=2e3,E1=400,S1=300,Xs=1450,T1=[.2,.7,.2,1],C1="rgba(255, 190, 110, 0.35)",au=8200,Ra=140,Ys=260,ou=.13,R1=.8;function _1(e,t,n,r,a){const o=e.alcove,i=(o.left+o.right)/2;let d=t.h/e.fill/(o.floor-o.top),u=d*e.aspect;const g=r??t.x+t.w/2;if(n){const E=g,R=t.y+t.h,C=n.x+n.w,D=n.y+n.h,h=Math.max((E-n.x)/(i-Qo),(C-E)/(1-Qo-i)),p=Math.max((R-n.y)/(o.floor-Qo),(D-R)/(1-Qo-o.floor)),f=Math.max(1,h/u,p/d),m=Math.max(1,2*(g-t.x)),y=a===void 0?1/0:Math.max(1,m/(a*(o.right-o.left)*u)),s=Math.min(f,y);u*=s,d*=s}const x=g-u*i,w=t.y+t.h-d*o.floor;return{bg:{x,y:w,w:u,h:d},niche:{x:x+u*o.left,y:w+d*o.top,w:u*(o.right-o.left),h:d*(o.floor-o.top)},body:t}}function k0(e){return`rgba(4, 6, 9, ${e})`}function E0(e){return`rgba(4, 6, 9, ${Math.min(.94,e+f1).toFixed(3)})`}function N1(e){const t=d=>(d*100).toFixed(2),n=(e.niche.x+e.niche.w/2-e.bg.x)/e.bg.w,r=(e.niche.y+e.niche.h/2-e.bg.y)/e.bg.h,a=e.niche.w*h1/e.bg.w,o=e.niche.h*u1/e.bg.h,i="var(--room-scrim-near)";return`radial-gradient(${t(a)}% ${t(o)}% at ${t(n)}% ${t(r)}%, ${i} 0%, ${i} ${t(p1)}%, var(--room-scrim-far) 100%)`}function iu(e,t){const n=e[0],r=e[e.length-1];if(t<=n.t)return n.v;if(t>=r.t)return r.v;for(let a=1;a<e.length;a++){const o=e[a];if(t<=o.t){const i=e[a-1],l=(t-i.t)/(o.t-i.t);return i.v+(o.v-i.v)*l}}return r.v}function A1(e,t,n){const r=t-e;return r>n?e+n:r<-n?e-n:t}function L1(e,t){const[n,r,a,o]=[e[0],e[1],e[2],e[3]];if(t<=0)return 0;if(t>=1)return 1;const i=g=>3*(1-g)*(1-g)*g*n+3*(1-g)*g*g*a+g*g*g;let l=0,d=1,u=t;for(let g=0;g<24;g++)i(u)<t?l=u:d=u,u=(l+d)/2;return 3*(1-u)*(1-u)*u*r+3*(1-u)*u*u*o+u*u*u}function Qs(e,t){const n=t.getBoundingClientRect(),r=e.getBoundingClientRect();let a=r.left,o=r.top,i=r.width,l=r.height;for(let d=e;d&&d!==t;d=d.parentElement){const u=getComputedStyle(d).transform;if(!u||u==="none")continue;const g=new DOMMatrixReadOnly(u);if(!g.a||!g.d)continue;const x=d.getBoundingClientRect();a=x.left-g.e+(a-x.left)/g.a,o=x.top-g.f+(o-x.top)/g.d,i/=g.a,l/=g.d}return{x:a-n.left,y:o-n.top,w:i,h:l}}function su(e){const t=e.getBoundingClientRect(),n=getComputedStyle(e),r=parseFloat(n.paddingLeft)||0,a=parseFloat(n.paddingTop)||0,o=parseFloat(n.paddingRight)||0,i=parseFloat(n.paddingBottom)||0;return{x:t.left+r,y:t.top+a,w:e.clientWidth-r-o,h:e.clientHeight-a-i}}function O1(e,t,n){const r=Math.min(t.w/e.bg.w,t.h/e.bg.h),a=e.bg.x+e.bg.w/2,o=e.bg.y+e.bg.h/2,i=t.w/2-r*a,l=t.h/2-r*o;return{s:r+(1-r)*n,tx:i*(1-n),ty:l*(1-n)}}function lu(e,t,n,r=0){const a=(e.s-1)*t+e.tx+e.s*r,o=(e.s-1)*n+e.ty;return`translate(${a.toFixed(2)}px, ${o.toFixed(2)}px) scale(${e.s.toFixed(4)})`}const zr=dc,P1=360/zr.length,Mt={easy:{scrim:.6,glow:"rgba(61, 220, 151, 0.16)",led:"#3ddc97",spillTop:"rgba(61, 220, 151, 0.05)",spillBottom:"rgba(61, 220, 151, 0.08)"},medium:{scrim:.53,glow:"rgba(180, 200, 235, 0.14)",led:"#9fb6e8",spillTop:"rgba(159, 182, 232, 0.05)",spillBottom:"rgba(159, 182, 232, 0.07)"},hard:{scrim:.47,glow:"rgba(242, 166, 60, 0.16)",led:"#F2A63C",spillTop:"rgba(242, 166, 60, 0.05)",spillBottom:"rgba(242, 166, 60, 0.09)"}},te={easy:{face:b.cream,hi:b.creamHi,lo:b.creamLo,deep:b.creamDeep,line:b.inkLine,ink:b.inkText,inkSoft:b.inkSoft,frame:"rgba(23, 25, 28, 0.16)",accent:b.cyan,accentDim:b.cyanDim,shade:"rgba(120, 108, 84, 0.42)",screwHi:"#FFFCF2",screwLo:b.creamDeep,wellRim:"rgba(255,255,255,0.06)",capEdge:"#9B8F76",capContact:"rgba(86, 76, 55, 0.40)"},medium:{face:"#AEB9C7",hi:"#D9E1EA",lo:"#8D99A8",deep:"#76828F",line:"#14181e",ink:"#14181f",inkSoft:"#23292f",frame:"rgba(20, 24, 30, 0.20)",accent:"#9FB6E8",accentDim:"rgba(159, 182, 232, 0.20)",shade:"rgba(58, 74, 96, 0.42)",screwHi:"#EDF2F8",screwLo:"#6E7A88",wellRim:"rgba(217,225,234,0.10)",capEdge:"#5C6774",capContact:"rgba(32, 44, 60, 0.44)"},hard:{face:"#262A31",hi:"#3E434D",lo:"#1A1D23",deep:"#0F1216",line:"#0a0c0f",ink:b.cream,inkSoft:"#B9C0CC",frame:"rgba(234, 227, 208, 0.14)",accent:"#F2A63C",accentDim:"rgba(242, 166, 60, 0.22)",shade:"rgba(0, 0, 0, 0.55)",screwHi:"#79818F",screwLo:"#14171b",wellRim:"rgba(185,192,204,0.34)",capEdge:"#080A0D",capContact:"rgba(0, 0, 0, 0.66)"}},od="rgba(255,255,255,0.85)",I1="rgba(255,255,255,0.34)",S0="rgba(255,255,255,0.12)",T0="rgba(255,255,255,0.95)",zt=4,du=1,cu=2,id=[`linear-gradient(180deg, ${I1} 0, ${S0} 1px, rgba(255,255,255,0) 3px)`,"linear-gradient(180deg, var(--tier-key-top, var(--sk-hi)) 0%, var(--sk-face) 54%, var(--tier-key-bottom, var(--sk-lo)) 100%)"].join(", "),C0=[`inset 0 1.5px 0 ${T0}`,"inset 0 0 0 1px rgba(255,255,255,0.20)","inset 0 -4px 5px var(--sk-shade)",`0 ${zt}px 0 var(--sk-cap-edge)`,`0 ${zt+1}px 0 var(--sk-line)`,`0 ${zt+2}px 7px var(--sk-cap-contact)`],sd=C0.join(", "),M1=["inset 0 2px 5px var(--sk-shade)","inset 0 0 0 1px rgba(255,255,255,0.10)","inset 0 -1px 0 rgba(255,255,255,0.30)",`0 ${du}px 0 var(--sk-cap-edge)`,`0 ${du+1}px 3px var(--sk-cap-contact)`].join(", "),Ft={easy:qs(te.easy),medium:qs(te.medium),hard:qs(te.hard)};function qs(e){return{plaqueTop:e.hi,plaqueBottom:e.lo,keyTop:e.hi,keyBottom:e.lo,frame:e.frame,label:e.ink}}const R0=.46,_0=.4,D1=4,$1=5,z1=6,ld="4, 6, 9";function N0({dim:e}){return c.jsx("div",{"aria-hidden":!0,className:"vend-reveal-scrim",style:{position:"absolute",top:"-100vmax",left:"-100vmax",right:"-100vmax",bottom:"-100vmax",zIndex:D1,pointerEvents:"none",background:`rgba(${ld}, ${e})`}})}const dd=27,hu=dd-2*2-2*1,F1="#FFB63A",H1="rgba(255, 182, 58, 0.55)",A0="#0E1116",L0=[`0 0 0 1px ${A0}`,"inset 0 1px 1.5px rgba(0,0,0,0.75)","0 0 0 2px var(--sk-cap-edge)","0 1px 0 1px rgba(255,255,255,0.34)"],j1=[`0 0 7px ${H1}`,"inset 0 1px 1px rgba(255, 236, 200, 0.55)",...L0].join(", "),B1=["inset 0 1px 2px rgba(0, 0, 0, 0.85)",...L0].join(", "),W1=700,U1="cubic-bezier(0.35, 0.9, 0.3, 1)",uu=[["--sk-face",te.easy.face],["--sk-hi",te.easy.hi],["--sk-lo",te.easy.lo],["--sk-deep",te.easy.deep],["--sk-line",te.easy.line],["--sk-ink",te.easy.ink],["--sk-ink-soft",te.easy.inkSoft],["--sk-accent",te.easy.accent],["--sk-accent-dim",te.easy.accentDim],["--sk-shade",te.easy.shade],["--sk-screw-hi",te.easy.screwHi],["--sk-screw-lo",te.easy.screwLo],["--sk-well-rim",te.easy.wellRim],["--sk-cap-edge",te.easy.capEdge],["--sk-cap-contact",te.easy.capContact],["--tier-led",Mt.easy.led],["--room-scrim-near",k0(Mt.easy.scrim)],["--room-scrim-far",E0(Mt.easy.scrim)],["--room-glow",Mt.easy.glow],["--tier-plaque-top",Ft.easy.plaqueTop],["--tier-plaque-bottom",Ft.easy.plaqueBottom],["--tier-key-top",Ft.easy.keyTop],["--tier-key-bottom",Ft.easy.keyBottom],["--tier-frame",Ft.easy.frame],["--tier-label",Ft.easy.label]],V1=.62,Ne={w:V1*ke.width,h:ke.height*(760/520),top:ke.top*(760/520),bodyRight:ke.left+ke.width},pu=2,fu=2,G1="#0E1116",yo=.028,Ja=Ne.bodyRight+yo,K1=(1+(yo+Ne.w)/ke.width)/2,X1=(yo+Ne.w)/2,Y1=190,Q1=790,ja=520,oa=520/760,O0=250,P0=148,Et=768,q1=(Et-O0)*oa,eo=44,fi=8,Z1=12,mi=2*(eo+fi+Z1),Fr=Ja+Ne.w-ke.left,J1=8,_a=8,I0=62,ew=24,M0=eo*2+6,tw=397,D0=Math.max((M0+ew)/Ne.w,tw/Ne.h),nw=Math.ceil(D0/oa+P0),mu="(max-width: 940px) and (orientation: portrait)",rw=["(min-width: 941px)","(orientation: landscape)"];function Zr(e){return rw.map(t=>e?`${t} and ${e}`:t).join(", ")}const aw=Zr(),Zs=Zr(`(max-height: ${Et-.02}px)`),gu=`(orientation: landscape) and (max-height: ${nw-.02}px)`,$0="linear-gradient(180deg, var(--sk-hi) 0%, var(--sk-face) 46%, var(--sk-lo) 100%)",ow=10,Na=18,Js=26,vu=18,z0=8,xu=8,iw=14,el=8,Rr=32,sw=22,lw=8,dw=4,cw=3,hw=12*.6,tl=6,qo=9;function uw(e,t){const n=e*BigInt(dn),r=n*jt[t]/pa;return{total:be(n),maxWin:be(r)}}const nl=8,Aa=4,pw=3;function fw(e,t){if(!e||!t)return 0;let n=0,r=e;for(;r&&r!==t;)n+=r.offsetTop,r=r.offsetParent;return r!==t?0:Math.max(0,Math.ceil(t.offsetHeight-n)+lw)}const or=(e,t)=>Math.ceil(e*hw+t*2+pw),mw=4,wu=305,gw=718/760,yu=.11,vw=.13,xw=.08,F0=vw*ke.width*(520/760),ww=gw-xw*F0;function H0(e,t){const n=t-e;return{left:e-yu*n,w:n*(1+2*yu)}}const bu=H0(ke.left,ke.left+ke.width),ku=H0(ke.left,Ja+Ne.w),_r=e=>`${(e*100).toFixed(4)}%`,yw=337,In=44,Mn=6,Eu=10,j0=780,B0=62,cc=56,cd=36+cc+10+6,bw=yn*In+(yn-1)*Mn,W0=8,U0=1.5,V0=10,kw=bw+2*(W0+U0)+2*V0,Ew=kw/Ne.w,Sw=655,Tw=Math.max(Ew,Sw),Cw=690,G0=10+cc,Rw=24/520,_w=G0+4,Nw=588.5/520,K0=.98,Aw=Math.round(K0*436),Su=12,Nr=13,Tu=12;function X0(e,t){return Math.min(Math.min(j0,Math.max(ja,t*B0/100)),(t-cd)*oa,(e-mi)/Fr)}function hd(e,t){return t<Et?!1:X0(e,t)>=Tw}function Cu(e,t){return hd(e,t)&&X0(e,t)>=Cw}const Ru=6,_u=20,Lw=.09,Y0=1.3,Ow=(Y0-1)/(780/520-1);function rl({wrap:e,className:t,children:n}){return e?c.jsx("div",{className:`vend-console-group${t?` ${t}`:""}`,children:n}):c.jsx(c.Fragment,{children:n})}const Nu=-8,Au=14,Pw=[],Iw=880,Lu=26,Ou=6,Mw=340;function Pu(e,t){const n=[],r=new Set,a=Math.min(e.length,t);for(let i=0;i<a;i++)n.push(e[i]),r.add(e[i]);let o=0;for(let i=a;i<t;i++){for(;r.has(o);)o++;n.push(o),r.add(o),o++}return n}function Dw(){const[e,t]=k.useState(!1);return k.useEffect(()=>{const n=window.matchMedia("(prefers-reduced-motion: reduce)");t(n.matches);const r=a=>t(a.matches);return n.addEventListener("change",r),()=>n.removeEventListener("change",r)},[]),e}function Q0({children:e,style:t,className:n,dark:r=!1}){return r?c.jsxs("div",{className:`vend-card vend-card-dark${n?` ${n}`:""}`,style:{position:"relative",overflow:"hidden",background:"linear-gradient(180deg, #191d25 0%, #10141a 100%)",border:`2px solid ${b.ink}`,borderRadius:12,padding:"16px 16px 14px",boxShadow:"inset 0 1px 0 rgba(255,255,255,0.10), inset 0 -1px 0 rgba(0,0,0,0.4), 0 8px 18px rgba(0,0,0,0.4)",...t},children:[c.jsx("span",{"aria-hidden":!0,style:{position:"absolute",top:0,left:14,right:14,height:2,borderRadius:1,background:"var(--tier-led, rgba(0,240,255,0.5))",opacity:.45}}),e]}):c.jsxs("div",{className:`vend-card${n?` ${n}`:""}`,style:{position:"relative",overflow:"hidden",background:$0,border:"2px solid var(--sk-line)",borderRadius:12,padding:"16px 16px 14px",color:"var(--sk-ink)",boxShadow:[`inset 0 2px 0 ${od}`,"inset 0 -3px 4px var(--sk-shade)","inset 2px 0 3px rgba(255,255,255,0.35)","0 6px 16px rgba(0,0,0,0.45)"].join(", "),...t},children:[c.jsx("span",{"aria-hidden":!0,style:{position:"absolute",top:5,left:14,right:14,height:3,borderRadius:2,background:"var(--tier-led, #00F0FF)",boxShadow:"0 0 7px var(--tier-led, #00F0FF), inset 0 1px 1px rgba(0,0,0,0.35)",opacity:.8}}),c.jsx("span",{"aria-hidden":!0,style:{position:"absolute",inset:4,borderRadius:8,border:"1px solid var(--tier-frame, rgba(23,25,28,0.16))",pointerEvents:"none"}}),[{left:7},{right:7}].map((a,o)=>c.jsx("span",{"aria-hidden":!0,className:"vend-screw",style:{position:"absolute",top:7,...a}},o)),c.jsx("span",{"aria-hidden":!0,className:"vend-doodle"}),e]})}function $w({children:e}){return c.jsx("div",{className:"vend-label",style:{fontFamily:b.mono,fontSize:12,fontWeight:700,letterSpacing:"0.14em",color:"var(--tier-label, var(--sk-ink))",marginBottom:10,paddingBottom:6,borderBottom:"1px solid var(--sk-deep)"},children:e})}function zw({children:e,size:t=15,coin:n=!1,className:r,style:a}){return c.jsxs("span",{className:`vend-ledwell${n?" has-coin":""}${r?` ${r}`:""}`,style:{fontSize:`calc(${t}px * var(--vend-fit, 1))`,...a},children:[e,n&&c.jsx("span",{"aria-hidden":!0,className:"vend-coinslot"})]})}const al=11,Fw=[{div:1000000000000000n,suffix:"B"},{div:1000000000000n,suffix:"M"},{div:1000000000n,suffix:"K"}];function Hw(e){const t=e<0n,n=t?-e:e;for(const r of Fw)if(n>=r.div){const a=n/r.div,o=n%r.div/(r.div/10n);return`${t?"-":""}${a}.${o}${r.suffix}`}return null}let La=null;function Iu(e,t,n,r){return La||(La=document.createElement("canvas").getContext("2d")),La?(La.font=`${t.fontStyle} ${t.fontWeight} ${n}px ${t.fontFamily}`,La.measureText(e).width+r*e.length):0}function q0(e){return parseFloat(e.borderLeftWidth)+parseFloat(e.borderRightWidth)+parseFloat(e.paddingLeft)+parseFloat(e.paddingRight)}function Mu(e){const t=getComputedStyle(e),n=parseFloat(t.width);return Number.isNaN(n)?0:t.boxSizing==="border-box"?n-q0(t):n}function jw(e,t){if(t==="self")return Mu(e);const n=e.parentElement;if(!n)return 0;const r=getComputedStyle(n);let a=Mu(n);const o=parseFloat(r.columnGap)||0,i=e.getBoundingClientRect();for(const l of Array.from(n.children)){if(l===e)continue;const d=getComputedStyle(l);if(d.position==="absolute"||d.position==="fixed"||d.display==="none")continue;const u=l.getBoundingClientRect();if(u.width<=0||u.bottom<=i.top||u.top>=i.bottom)continue;const g=parseFloat(d.width);a-=(Number.isNaN(g)?0:g)+(parseFloat(d.marginLeft)||0)+(parseFloat(d.marginRight)||0)+o}return a-q0(getComputedStyle(e))}function Z0(e,t,n,r){const[a,o]=k.useState(1),i=k.useRef(1),[l,d]=k.useState(!1);return k.useLayoutEffect(()=>{var E;const u=e.current;if(!u)return;let g=!0;const x=()=>{if(!g)return;const R=getComputedStyle(u),C=parseFloat(R.fontSize);if(!C)return;const D=C/i.current,h=(parseFloat(R.letterSpacing)||0)*D/C,p=jw(u,r);if(p<=0)return;const f=Iu(t,R,D,h);let m=!1,y=1;if(f>p&&(y=p/f,D*y<al))if(n!==null){m=!0;const s=Iu(n,R,D,h);y=s>p?Math.max(al/D,p/s):1}else y=al/D;y=Math.min(1,Math.floor(y*1e3)/1e3),Math.abs(y-i.current)>5e-4&&(i.current=y,o(y)),d(s=>s===m?s:m)};x();const w=new ResizeObserver(x);return w.observe(u),u.parentElement&&w.observe(u.parentElement),(E=document.fonts)==null||E.ready.then(x),()=>{g=!1,w.disconnect()}},[e,t,n,r,a]),{fit:a,compact:l}}function Zo({lamports:e,size:t=15,coin:n=!1,className:r,avail:a="self"}){const o=k.useRef(null),i=be(e),l=Hw(e),{fit:d,compact:u}=Z0(o,i,l,a);return c.jsxs("span",{ref:o,className:`vend-ledwell${n?" has-coin":""}${r?` ${r}`:""}`,style:{fontSize:`calc(${t}px * var(--vend-fit, 1))`,"--vend-fit":String(d)},children:[u&&l!==null?l:i,n&&c.jsx("span",{"aria-hidden":!0,className:"vend-coinslot"})]})}function Du({text:e,size:t,className:n,style:r}){const a=k.useRef(null),{fit:o}=Z0(a,e,null,"self");return c.jsx("div",{ref:a,className:n,style:{...r,fontSize:`calc(${t}px * var(--vend-fit, 1))`,"--vend-fit":String(o)},children:e})}const bn={fontFamily:b.mono,fontWeight:700,border:"1.5px solid var(--sk-line)",borderRadius:9,background:id,boxShadow:sd,color:"var(--sk-ink)",cursor:"pointer",minHeight:44,minWidth:44,touchAction:"manipulation"};function Ar({children:e,onClick:t,active:n=!1,disabled:r=!1,ariaLabel:a,grow:o=!1}){return c.jsx("button",{type:"button",onClick:t,disabled:r,"aria-label":a,"aria-pressed":n,className:"vend-hwkey",style:{...bn,fontSize:13,padding:"0 12px",flex:o?1:void 0,whiteSpace:"nowrap",boxShadow:n?["inset 0 0 0 2px var(--sk-accent)","inset 0 0 9px var(--sk-accent-dim)","0 0 12px var(--sk-accent-dim)",...C0].join(", "):bn.boxShadow,opacity:r?.62:1},children:e})}function ud({pack:e,delayMs:t=0,hidden:n=!1,width:r}){const a=!n&&e.cls==="gold",o=e.multiplierBps===0n;return c.jsxs("div",{className:"vend-chip",style:{animationDelay:`${t}ms`,fontFamily:b.mono,fontWeight:700,fontSize:13,lineHeight:"15px",padding:"3px 7px",...r?{width:r,minWidth:0,boxSizing:"border-box"}:{minWidth:I0},textAlign:"center",whiteSpace:"nowrap",borderRadius:9,border:`1px solid ${a?b.gold:n||o?b.cardEdge:"rgba(122,134,152,0.45)"}`,background:a?b.goldDim:"rgba(255,255,255,0.04)",color:a?b.gold:n||o?b.faint:b.text,boxShadow:a?`0 0 14px ${b.goldDim}`:"none"},children:[n?"?":o?"EMPTY":be(e.payoutLamports),c.jsx("div",{className:"vend-chip-mult",style:{fontSize:11,lineHeight:"12px",fontWeight:600,color:a?b.gold:b.faint,opacity:n||o?0:1},children:n||o?" ":Zt(e.multiplierBps)})]})}function $u(e){return e.cls==="gold"?"gold":e.multiplierBps===0n?"empty":e.multiplierBps<10000n?"common":"rare"}const ir={empty:{label:"EMPTY",color:"#8b95a5",ray:"150,160,175",rayAlpha:0},common:{label:"COMMON",color:"#bfe6f2",ray:"120,200,230",rayAlpha:.22},rare:{label:"RARE",color:"#7fd7ff",ray:"80,200,255",rayAlpha:.4},gold:{label:"GOLD",color:"#f0b542",ray:"240,181,66",rayAlpha:.65}},Bw=700,pd=620,Ww=3,Uw=170,gi=1050,zu=620,Fu=45,Lr=460,Hu=145,Vw=260,ju=.55,Ui=620,Gw=380,fd=.62,Bu=4,Kw=8,Wu=6,Xw=1.39,Yw=10,ol=210,Uu=300,Jo=72,Qw=10,qw=84,Vu=14,Zw=10,Jw=3,ey=12,ty=30,Gu=4,Ku=4,Xu=1.4,ny=320,ry={easy:"./skin/pack-standard-cut.png",medium:"./skin/pack-storm-cut.png",hard:"./skin/pack-obsidian-cut.png"};function ay({outcome:e,tier:t,onFinish:n}){const[r,a]=k.useState("enter"),[o,i]=k.useState(!1),l=k.useRef([]),d=k.useRef(null),[u,g]=k.useState({w:520,h:760}),[x,w]=k.useState(0),E=k.useRef(null),[R,C]=k.useState(qw),D=k.useRef(null),[h,p]=k.useState(ty);k.useEffect(()=>{const Y=[[E.current,U=>C(Math.ceil(U))],[D.current,U=>p(Math.ceil(U))]],Ce=[];for(const[U,re]of Y){if(!U)continue;const ve=()=>{const Je=U.getBoundingClientRect().height;Je>0&&re(Je)};ve();const Re=new ResizeObserver(ve);Re.observe(U),Ce.push(Re)}return()=>Ce.forEach(U=>U.disconnect())},[]),k.useEffect(()=>{const Y=d.current,Ce=()=>{const ve=d.current;ve&&ve.clientWidth>0&&g({w:ve.clientWidth,h:ve.clientHeight})};Ce();const U=Y?new ResizeObserver(Ce):null;Y&&U&&U.observe(Y);const re=()=>{const ve=d.current;if(!ve)return;const Re=ve.getBoundingClientRect();w(Math.max(0,Math.round(Re.bottom-window.innerHeight)))};return re(),window.addEventListener("resize",re),window.addEventListener("scroll",re,{passive:!0}),()=>{U==null||U.disconnect(),window.removeEventListener("resize",re),window.removeEventListener("scroll",re)}},[]);const f=e.packs.length,m=e.packs.some(Y=>Y.cls==="gold"),y=ry[t],s=f>0?e.totalWagerLamports/BigInt(f):0n,T=wo(s,jt[t]),A=Math.max(ir.empty.label.length,`+${be(T)}`.length),$=Math.min(f,5),P=Math.ceil(f/$),B=10,ge=Math.min(u.w,560),ie=Math.min(P<=1?150:118,Math.floor((ge-24-B*($-1))/$)),Se=Math.max(0,u.h-x),st=Vu+h+Zw,lt=R+Jo+Qw,xt=Math.max(0,Se-st-lt),_=Math.max(0,Se-st-R-Jo-Gu),H=Math.ceil(A*Wu*fd)+Bu,W=Math.floor((_-(P-1)*Ku)/P),I=Math.min(ie,Math.max(Math.floor(W/Xu),H)),K=Math.round(I*Xu),Te=$*I+($-1)*B,se=P*K+(P-1)*B,Le=P>1&&se>xt?Math.max(Ku,Math.min(B,Math.floor((xt-P*K)/(P-1)))):B,Z=P*K+(P-1)*Le,wt=Math.max(st,Math.min(Math.round((Se-Z)/2)-30,Se-R-Jo-Gu-Z)),Ue=Zt(jt[t]).length,Me=Y=>Math.floor((I-Bu)/(Y*fd)),Ot=Math.max(Wu,Math.min(Math.round(I*.18),Me(A))),qe=Math.min(Math.round(I*.115),Me(Ue)),pn=qe>=Kw,rr=Math.min(1,(ge/2-Yw)/(ol/2*Xw)),Vt=()=>{l.current.forEach(Y=>window.clearTimeout(Y)),l.current=[]};k.useEffect(()=>{if(Vt(),window.matchMedia("(prefers-reduced-motion: reduce)").matches)return a("done"),Vt;const Y=Bw,Ce=Y+pd,U=Ce+gi,re=U+zu+f*Fu,ve=X=>re+X*Hu+Lr*ju,Je=ve(f-1)+Lr+(m?Ui:0);l.current.push(window.setTimeout(()=>a("hold"),Y),window.setTimeout(()=>{a("torn"),Kx()},Ce),window.setTimeout(()=>a("spread"),U),window.setTimeout(()=>a("flip"),re),window.setTimeout(()=>a("done"),Je));for(let X=0;X<Ww;X++)l.current.push(window.setTimeout(Gx,Y+X*Uw));let V=!1;return e.packs.forEach((X,et)=>{const Ve=$u(X),j=ve(et);l.current.push(window.setTimeout(Ve==="gold"?pi:Ve==="empty"?Xx:Yx,j)),Ve==="gold"&&!V&&(V=!0,l.current.push(window.setTimeout(()=>i(!0),j),window.setTimeout(()=>i(!1),j+Ui)))}),e.totalPayoutLamports<e.totalWagerLamports&&l.current.push(window.setTimeout(Qx,Je)),Vt},[]);const Ln=()=>{if(Vt(),i(!1),r==="done"){n();return}a("done")},nn=r==="hold",fn=r!=="enter"&&r!=="hold",Ze=r==="spread"||r==="flip"||r==="done",Gt=r==="flip"||r==="done",Pt=r==="done",On=r==="flip";return c.jsxs(c.Fragment,{children:[c.jsx(N0,{dim:_0}),c.jsxs("div",{ref:d,onClick:Ln,role:"button",tabIndex:0,"aria-label":"Reveal all cards",onKeyDown:Y=>{(Y.key==="Enter"||Y.key===" "||Y.key==="Spacebar")&&(Y.preventDefault(),Ln())},style:{position:"absolute",top:0,left:0,right:"var(--vend-clear-r, 0px)",bottom:"max(var(--vend-panel-h, 0px), var(--vend-legal-h, 0px))",zIndex:z1,borderRadius:18,overflow:"hidden",cursor:"pointer",background:`radial-gradient(62% 56% at 50% 44%, rgba(${m&&Gt?ir.gold.ray:"90,140,170"},${Gt?.12:.05}) 0%, rgba(${m&&Gt?ir.gold.ray:"90,140,170"},${Gt?.05:.02}) 55%, rgba(0,0,0,0) 100%)`,transition:"background 600ms ease"},children:[c.jsx("div",{ref:D,style:{position:"absolute",top:Vu,left:0,right:0,zIndex:4,textAlign:"center",fontFamily:b.mono,fontSize:12,letterSpacing:"0.18em",color:b.dim,padding:"0 10px",lineHeight:"15px"},children:c.jsxs("span",{style:{display:"inline-block",padding:`${Jw}px ${ey}px`,borderRadius:999,background:"rgba(4,6,9,0.86)",color:b.dimLift},children:[c.jsx("span",{style:{whiteSpace:"nowrap"},children:f===1?"YOUR PACK":`YOUR ${f} PACKS`})," ",c.jsxs("span",{style:{whiteSpace:"nowrap"},children:["· ",e.tierLabel]})]})}),c.jsx("button",{type:"button",onClick:Y=>{Y.stopPropagation(),Vt(),n()},style:{...bn,position:"absolute",bottom:14+x,right:14,fontSize:12,padding:"0 16px",color:b.cyan,borderColor:b.cyan,background:"rgba(4,6,9,0.7)",zIndex:3},children:"SKIP · SHOW RESULT"}),c.jsxs("div",{"aria-hidden":!0,style:{position:"absolute",left:"50%",top:"38%",width:ol,height:Uu,marginLeft:-ol/2,marginTop:-Uu/2,zIndex:2,pointerEvents:"none",transform:`scale(${rr})`,transformOrigin:"center center"},children:[c.jsx("img",{src:y,alt:"",className:r==="enter"?"rip-pack-in":nn?"rip-hold":fn&&!Ze?"rip-lip-tear":"",style:{position:"absolute",left:0,top:0,width:210,clipPath:"inset(0 0 87% 0)",transformOrigin:"14% 90%",opacity:Ze?0:1,zIndex:3}}),c.jsx("img",{src:y,alt:"",className:r==="enter"?"rip-pack-in":nn?"rip-hold":fn&&!Ze?"rip-body-shake":"",style:{position:"absolute",left:0,top:0,width:210,clipPath:"inset(11% 0 0 0)",transform:Ze?"translateY(190px) rotate(-7deg) scale(0.92)":"translateY(0) rotate(0) scale(1)",opacity:Ze?0:1,transition:"transform 520ms cubic-bezier(0.5, 0, 0.75, 0.4), opacity 460ms ease",zIndex:2}}),!fn&&c.jsx("div",{className:"rip-shimmer",style:{position:"absolute",left:8,top:10,width:194,height:272,borderRadius:10,background:"linear-gradient(115deg, transparent 30%, rgba(255,255,255,0.18) 46%, rgba(255,255,255,0.05) 54%, transparent 70%)",backgroundSize:"250% 250%",zIndex:4}}),nn&&c.jsx("div",{"aria-hidden":!0,className:"rip-anticipate",style:{position:"absolute",left:"50%",top:"50%",width:420,height:420,marginLeft:-210,marginTop:-210,borderRadius:"50%",border:"2px solid rgba(196,226,244,0.7)",boxShadow:"0 0 34px rgba(150,200,230,0.4), inset 0 0 46px rgba(150,200,230,0.26)",zIndex:1,pointerEvents:"none"}}),fn&&!Ze&&c.jsx("div",{className:"rip-seam",style:{position:"absolute",left:5,top:38,width:200,height:3,transformOrigin:"left center",background:"linear-gradient(90deg, transparent, rgba(255,235,190,0.95), transparent)",filter:"blur(1px)",zIndex:4}})]}),c.jsx("div",{className:o?"rip-freeze-hold":"",style:{position:"absolute",left:"50%",top:wt,width:Te,marginLeft:-Te/2,height:Z,zIndex:1},children:e.packs.map((Y,Ce)=>{const U=$u(Y),re=ir[U],ve=Ce%$,Re=Math.floor(Ce/$),Je=ve*(I+B),V=Re*(K+Le),X=Te/2-Je-I/2,et=760*.38-wt-V-K/2,j=(Ce*37%17%9-4)*1.6,xe=Pt||r==="flip",yt=Pt?0:Ce*Fu,we=Pt?0:Ce*Hu,mn=On?U==="empty"?"rip-deflate":"rip-hit":"",rn=Math.round(we+Lr*ju);return c.jsx("div",{style:{position:"absolute",left:Je,top:V,width:I,height:K,perspective:700,transform:Ze?`translate(0px, 0px) rotate(${j*.4}deg) scale(1)`:`translate(${X}px, ${et}px) rotate(${j*4}deg) scale(0.24)`,opacity:Ze?1:0,transition:`transform ${zu}ms cubic-bezier(0.22, 1.15, 0.3, 1) ${yt}ms, opacity 260ms ease ${yt}ms`},children:c.jsxs("div",{className:mn,style:{position:"absolute",inset:0,perspective:700,animationDelay:`${rn}ms`},children:[U==="gold"&&c.jsx("div",{"aria-hidden":!0,className:"rip-rays",style:{position:"absolute",width:I*3.4,height:I*3.4,left:"50%",top:"50%",marginLeft:-I*3.4/2,marginTop:-I*3.4/2,background:`repeating-conic-gradient(rgba(${re.ray},${xe?re.rayAlpha:0}) 0deg 5deg, rgba(0,0,0,0) 5deg 16deg)`,maskImage:"radial-gradient(circle, rgba(0,0,0,0.9) 10%, rgba(0,0,0,0) 60%)",WebkitMaskImage:"radial-gradient(circle, rgba(0,0,0,0.9) 10%, rgba(0,0,0,0) 60%)",transition:`background 400ms ease ${we}ms`}}),c.jsxs("div",{style:{position:"absolute",inset:0,transformStyle:"preserve-3d",transform:xe?"rotateY(0deg)":"rotateY(180deg)",transition:`transform ${Lr}ms cubic-bezier(0.3, 0.9, 0.32, 1.15) ${we}ms`},children:[c.jsx("img",{src:`/skin/cards/${e.tier}-${U}.png`,alt:"",style:{position:"absolute",inset:0,width:"100%",height:"100%",objectFit:"cover",borderRadius:10,backfaceVisibility:"hidden",border:`2px solid ${U==="gold"?b.gold:"rgba(13,15,21,0.9)"}`,boxShadow:U==="gold"&&xe?`0 0 22px rgba(${re.ray},0.55)`:"0 8px 18px rgba(0,0,0,0.45)",transition:`box-shadow 400ms ease ${we}ms`}}),U==="empty"&&c.jsx("div",{"aria-hidden":!0,style:{position:"absolute",inset:0,borderRadius:10,backfaceVisibility:"hidden",background:"rgba(12, 15, 20, 0.32)",display:"flex",alignItems:"center",justifyContent:"center"},children:c.jsx("svg",{viewBox:"0 0 100 100",style:{width:"46%",height:"46%",opacity:.5},children:c.jsx("polygon",{points:"50,8 86,29 86,71 50,92 14,71 14,29",fill:"none",stroke:"#aab3bf",strokeWidth:"5"})})}),c.jsx("img",{src:"./skin/cards/back.png",alt:"",style:{position:"absolute",inset:0,width:"100%",height:"100%",objectFit:"cover",borderRadius:10,backfaceVisibility:"hidden",transform:"rotateY(180deg)",border:"2px solid rgba(13,15,21,0.9)"}})]}),c.jsxs("div",{className:"rip-card-value",style:{position:"absolute",left:0,right:0,bottom:Math.round(K*.06),textAlign:"center",fontFamily:b.mono,fontWeight:800,fontSize:Ot,lineHeight:1.15,whiteSpace:"nowrap",overflow:"hidden",color:re.color,background:U==="gold"?"linear-gradient(180deg, rgba(6,8,12,0.82) 0%, rgba(6,8,12,0.93) 100%)":void 0,borderRadius:U==="gold"?6:void 0,paddingTop:U==="gold"?2:void 0,paddingBottom:U==="gold"?3:void 0,textShadow:U==="gold"?"0 1px 2px rgba(0,0,0,1), 0 0 6px rgba(0,0,0,0.9)":"0 2px 8px rgba(0,0,0,0.9)",opacity:xe?1:0,transform:xe?"scale(1)":"scale(1.6)",transition:`opacity 240ms ease ${we+Lr*.6}ms, transform 240ms cubic-bezier(0.2, 1.4, 0.3, 1) ${we+Lr*.6}ms`},children:[Y.multiplierBps===0n?ir.empty.label:`+${be(Y.payoutLamports)}`,pn&&c.jsx("div",{className:"rip-card-factor",style:{fontWeight:600,fontSize:qe,lineHeight:1.25,whiteSpace:"nowrap",overflow:"hidden",opacity:Y.multiplierBps===0n?0:.82},children:Y.multiplierBps===0n?" ":Zt(Y.multiplierBps)})]})]})},Y.packIndex)})}),o&&c.jsx("div",{"aria-hidden":!0,className:"rip-goldfreeze",style:{position:"absolute",inset:0,zIndex:2,pointerEvents:"none",background:`radial-gradient(58% 52% at 50% 46%, rgba(${ir.gold.ray},0.22) 0%, rgba(${ir.gold.ray},0.06) 42%, rgba(0,0,0,0) 74%)`}}),c.jsx("div",{ref:E,className:"rip-ribbon",style:{position:"absolute",left:0,right:0,bottom:Jo+x,textAlign:"center",fontFamily:b.mono,fontWeight:800,fontSize:30,color:e.totalPayoutLamports>=e.totalWagerLamports?b.gold:b.text,textShadow:"0 2px 10px rgba(0,0,0,0.85)",opacity:Pt?1:0,transform:Pt?"translateY(0)":"translateY(14px)",transition:"opacity 380ms ease, transform 380ms cubic-bezier(0.2, 1.1, 0.3, 1)"},children:c.jsxs("span",{className:"rip-ribbon-plate",children:[be(e.totalPayoutLamports),c.jsxs("span",{style:ge<ny?{display:"block",fontSize:13,color:b.dim,marginTop:2}:{fontSize:13,color:b.dim,marginLeft:10},children:[Zt(e.aggregateBps)," · NET"," ",e.totalPayoutLamports>=e.totalWagerLamports?`+${be(e.totalPayoutLamports-e.totalWagerLamports)}`:`−${be(e.totalWagerLamports-e.totalPayoutLamports)}`]}),c.jsx("div",{style:{fontFamily:b.mono,fontWeight:600,fontSize:11,letterSpacing:"0.24em",color:b.cyan,marginTop:8},children:"TAP TO CONTINUE"})]})})]})]})}const Or=[11,10,9],Oa=[.12,.06,.02],oy=16;function iy(e,t,n){const r={label:e,fs:Or[0],ls:Oa[0]},a=n-oy;if(a<=0)return r;const o=(i,l,d)=>i.length*l*(fd+d)<=a;for(const i of Oa)if(o(e,Or[0],i))return{label:e,fs:Or[0],ls:i};for(const i of Or)for(const l of Oa)if(o(t,i,l))return{label:t,fs:i,ls:l};return{label:t,fs:Or[Or.length-1],ls:Oa[Oa.length-1]}}function sy({outcome:e,onCollect:t}){const[n,r]=k.useState(null),a=k.useRef(null),[o,i]=k.useState(0);k.useEffect(()=>{const s=a.current;if(!s)return;const T=()=>i(s.getBoundingClientRect().width);T();const A=new ResizeObserver(T);return A.observe(s),()=>A.disconnect()},[]);const l=k.useRef(null),[d,u]=k.useState(!1),[g,x]=k.useState(!1);k.useEffect(()=>{const s=l.current;if(!s||typeof ResizeObserver>"u")return;const T=()=>{const $=l.current;$&&u($.scrollHeight-$.clientHeight>z0)};T();const A=new ResizeObserver(T);return A.observe(s),()=>A.disconnect()},[]);const w=k.useRef(null),[E,R]=k.useState({rows:[],w:0}),C=e.packs.length;k.useEffect(()=>{const s=w.current;if(!s)return;const T=()=>{const $=w.current;if(!$)return;const P=getComputedStyle($),B=$.clientWidth-(parseFloat(P.paddingLeft)||0)-(parseFloat(P.paddingRight)||0);let ge=0,ie=0;const Se=Array.from($.querySelectorAll(".vend-chip"));for(const se of Se){const Le=se,Z=getComputedStyle(Le);ie=Math.max(ie,(parseFloat(Z.paddingLeft)||0)+(parseFloat(Z.paddingRight)||0)+(parseFloat(Z.borderLeftWidth)||0)+(parseFloat(Z.borderRightWidth)||0));const wt=document.createTreeWalker(Le,NodeFilter.SHOW_TEXT);let Ue;for(;Ue=wt.nextNode();){if(!Ue.textContent||!Ue.textContent.trim())continue;const Me=document.createRange();Me.selectNodeContents(Ue);for(const Ot of Array.from(Me.getClientRects()))ge=Math.max(ge,Ot.width)}}if(B<=0||Se.length===0||ge<=0)return;const st=Math.ceil(ge+ie),lt=Math.max(st,I0+ie),xt=Math.max(1,Math.floor((B+_a)/(st+_a))),_=Math.max(1,Math.ceil(C/xt)),H=Math.floor(C/_),W=C%_,I=[];for(let se=0;se<_;se++)I.push(H+(se<W?1:0));const K=I[0]??1,Te=Math.max(1,Math.min(lt,Math.floor((B-_a*(K-1))/K)));R(se=>se.w===Te&&se.rows.length===I.length&&se.rows.every((Le,Z)=>Le===I[Z])?se:{rows:I,w:Te})};T();const A=new ResizeObserver(T);return A.observe(s),()=>A.disconnect()},[C]);const D=e.totalPayoutLamports>=e.totalWagerLamports,h=iy(n===!0?"✓ ROUND VERIFIED · VIEW RECEIPT":n===!1?"! VERIFICATION MISMATCH · VIEW RECEIPT":"VERIFYING ROUND… · VIEW RECEIPT",n===!0?"✓ VERIFIED · RECEIPT":n===!1?"! MISMATCH · RECEIPT":"VERIFYING… · RECEIPT",o),p=h.label;k.useEffect(()=>{let s=!0;return(async()=>{try{const T=e.serverSeedHex.match(/.{2}/g);if(!T)throw new Error("bad seed hex");const A=new Uint8Array(T.map(B=>parseInt(B,16))),$=new Uint8Array(await crypto.subtle.digest("SHA-256",A));if(Array.from($).map(B=>B.toString(16).padStart(2,"0")).join("")!==e.serverSeedHashHex){s&&r(!1);return}for(const B of e.packs)if(await w0(A,B.packIndex,e.tier)!==B.roll){s&&r(!1);return}s&&r(!0)}catch{s&&r(!1)}})(),()=>{s=!1}},[e]);const f=k.useRef(null),[m,y]=k.useState({h:0,shift:0});return k.useEffect(()=>{const s=()=>{const A=f.current;if(!A)return;const $=A.getBoundingClientRect(),P=Math.max($.top,0),B=Math.min($.bottom,window.innerHeight);y({h:Math.max(0,Math.round(B-P)),shift:Math.round((P+B)/2-($.top+$.bottom)/2)})};s();const T=typeof ResizeObserver<"u"&&f.current?new ResizeObserver(s):null;return T&&f.current&&T.observe(f.current),window.addEventListener("resize",s),window.addEventListener("scroll",s,{passive:!0}),()=>{T==null||T.disconnect(),window.removeEventListener("resize",s),window.removeEventListener("scroll",s)}},[]),c.jsxs(c.Fragment,{children:[c.jsx(N0,{dim:R0}),c.jsx("div",{ref:f,className:"vend-settled-pos",style:{position:"absolute",top:0,left:"var(--vend-clear-l, 0px)",right:"var(--vend-clear-r, 0px)",bottom:"max(var(--vend-panel-h, 0px), var(--vend-legal-h, 0px))",display:"flex",alignItems:"center",justifyContent:"center",zIndex:$1},children:c.jsxs(Q0,{dark:!0,className:"vend-receipt",style:{width:"min(430px, 92%)",maxHeight:m.h>0?Math.max(160,m.h-16):"92%",transform:m.shift!==0?`translateY(${m.shift}px)`:void 0,overflow:"hidden",display:"flex",flexDirection:"column",minHeight:0,position:"relative",border:"1px solid rgba(13,15,21,0.9)",boxShadow:"inset 0 1px 0 rgba(255,255,255,0.09), inset 0 -1px 0 rgba(0,0,0,0.45), 0 18px 40px rgba(0,0,0,0.5)"},children:[[{top:7,left:8},{top:7,right:8},{bottom:7,left:8},{bottom:7,right:8}].map((s,T)=>c.jsx("span",{"aria-hidden":!0,style:{position:"absolute",width:4,height:4,borderRadius:2,background:"rgba(122,134,152,0.5)",boxShadow:"inset 0 1px 1px rgba(0,0,0,0.6)",...s,zIndex:1}},T)),c.jsxs("div",{ref:l,className:`vend-receipt-scroll${d?"":" is-static"}${g?" is-scrolled":""}`,onScroll:s=>x(s.currentTarget.scrollTop>0),style:{flex:"1 1 auto",minHeight:0,overscrollBehavior:"contain"},children:[c.jsx("div",{style:{fontFamily:b.mono,fontSize:12,letterSpacing:"0.18em",color:b.dim,textAlign:"center"},children:e.goldCount>0?"GOLD VEND":e.totalPayoutLamports>0n?"PAID OUT":"NO RETURN"}),c.jsx(Du,{size:40,text:be(e.totalPayoutLamports),style:{fontFamily:b.mono,fontWeight:800,textAlign:"center",color:D?b.gold:b.text,margin:"6px 0 2px"}}),c.jsx(Du,{size:20,text:`NET ${D?`+${be(e.totalPayoutLamports-e.totalWagerLamports)}`:`−${be(e.totalWagerLamports-e.totalPayoutLamports)}`}`,style:{fontFamily:b.mono,fontWeight:800,letterSpacing:"0.04em",color:D?b.gold:b.text,textAlign:"center",marginTop:2}}),c.jsxs("div",{className:"vend-settled-meta",style:{fontFamily:b.mono,fontSize:13,color:b.dim,marginTop:6},children:[c.jsx("span",{className:"vend-nb",children:e.tierLabel}),c.jsx("span",{className:"vend-sep-vh",children:" · "}),c.jsxs("span",{className:"vend-nb",children:[be(e.totalWagerLamports)," staked"]}),c.jsx("span",{className:"vend-sep-vh",children:" · "}),c.jsx("span",{className:"vend-nb",children:Zt(e.aggregateBps)}),c.jsx("span",{className:"vend-sep-vh",children:" · "}),c.jsx("span",{style:{whiteSpace:"nowrap"},children:e.goldCount>0?`${e.goldCount} GOLD`:"no gold"})]}),c.jsx("div",{ref:w,className:"vend-chiprow",style:{display:"flex",gap:_a,margin:"14px 0",...E.rows.length>0?{flexDirection:"column",alignItems:"center"}:{flexWrap:"wrap",justifyContent:"center"}},children:E.rows.length>0?(()=>{let s=0;return E.rows.map((T,A)=>{const $=e.packs.slice(s,s+T);return s+=T,c.jsx("div",{className:"vend-chipline",style:{display:"flex",gap:_a,justifyContent:"center"},children:$.map(P=>c.jsx(ud,{pack:P,width:E.w},P.packIndex))},A)})})():e.packs.map(s=>c.jsx(ud,{pack:s},s.packIndex))}),c.jsxs("details",{ref:a,style:{marginTop:12},children:[c.jsx("summary",{style:{fontFamily:b.mono,fontSize:h.fs,letterSpacing:`${h.ls}em`,color:n===!0?b.cyan:n===!1?"#e5484d":b.faint,cursor:"pointer",whiteSpace:"nowrap"},children:p}),c.jsxs("div",{style:{fontFamily:b.mono,fontSize:11,color:b.dim,lineHeight:1.7,marginTop:8,wordBreak:"break-all"},children:[c.jsxs("div",{children:["round: ",e.roundIdHex]}),c.jsxs("div",{children:["seed hash (shown before the vend): ",e.serverSeedHashHex]}),c.jsxs("div",{children:["seed (revealed now): ",e.serverSeedHex]}),c.jsxs("div",{style:{marginTop:6},children:['each pack i draws roll = SHA-256(seed, "VENDPACK:',e.tier,'", i, attempt) mod 100000 and reads the ',e.tier.toUpperCase()," machine's fixed public prize table:"]}),e.packs.map(s=>c.jsxs("div",{children:["pack ",s.packIndex+1,": roll ",s.roll.toString()," → ",s.prizeId," (",Zt(s.multiplierBps),") →"," ",be(s.payoutLamports)]},s.packIndex))]})]})]}),c.jsx("button",{type:"button",onClick:t,className:"vend-collect",style:{...bn,boxShadow:["inset 0 1px 0 rgba(255,255,255,0.14)","inset 0 -3px 5px rgba(0,0,0,0.55)",`0 ${zt}px 0 #05070a`,`0 ${zt+1}px 0 rgba(0,240,255,0.28)`,`0 ${zt+2}px 8px rgba(0,0,0,0.62)`,"0 0 18px rgba(0,240,255,0.22)"].join(", "),flex:"0 0 auto",width:"100%",marginTop:12,fontSize:15,padding:"13px 0",borderColor:b.cyan,background:`linear-gradient(0deg, ${b.cyanDim}, ${b.cyanDim}), rgba(8,11,16,0.94)`,color:b.cyan,letterSpacing:"0.1em"},children:"COLLECT"})]})})]})}function ly(){const e=i1(),t=Dw(),[n,r]=k.useState(!1),a=k.useRef(null),[o,i]=k.useState(!0),[l,d]=k.useState(!1),[u,g]=k.useState(null),x=k.useRef(null),w=v=>{x.current=v,g(v)},[E,R]=k.useState(!0),[C,D]=k.useState(!1);k.useEffect(()=>{if(!n)return;d(!1);const v=()=>{const F=a.current;F&&i(F.scrollHeight-F.clientHeight>z0)};v(),window.addEventListener("resize",v);let L=null;return typeof ResizeObserver<"u"&&a.current&&(L=new ResizeObserver(v),L.observe(a.current)),()=>{window.removeEventListener("resize",v),L==null||L.disconnect()}},[n,o]);const{state:h}=e,[p,f]=k.useState(h.selectedTier),m=h.phase.kind,y=p,s=k.useRef(null),[T,A]=k.useState([]),[$,P]=k.useState(null),B=h.packCount,ge=v=>{m==="ready"&&A(L=>{if(L.includes(v))return L.filter(J=>J!==v);const F=[...L,v];for(;F.length>B;)F.shift();return F})};k.useEffect(()=>{A(v=>v.length>B?v.slice(0,B):v)},[B]);const[ie,Se]=k.useState(null),st=v=>{m==="ready"&&Se(L=>L===v?null:v)},lt=v=>{m!=="ready"||ie===null||(ge(ie*yn+v),Se(null))},xt=()=>{A([]),Se(null)},[_,H]=k.useState(()=>typeof window<"u"&&window.matchMedia(Zs).matches);k.useEffect(()=>{const v=window.matchMedia(Zs),L=()=>H(v.matches);return L(),v.addEventListener("change",L),()=>v.removeEventListener("change",L)},[]);const[W,I]=k.useState(()=>typeof window<"u"&&window.matchMedia(gu).matches);k.useEffect(()=>{const v=window.matchMedia(gu),L=()=>I(v.matches);return L(),v.addEventListener("change",L),()=>v.removeEventListener("change",L)},[]);const[K,Te]=k.useState(()=>typeof window<"u"&&hd(window.innerWidth,window.innerHeight)),[se,Le]=k.useState(()=>typeof window<"u"&&Cu(window.innerWidth,window.innerHeight));k.useEffect(()=>{const v=()=>{Te(hd(window.innerWidth,window.innerHeight)),Le(Cu(window.innerWidth,window.innerHeight))};return v(),window.addEventListener("resize",v),window.addEventListener("orientationchange",v),()=>{window.removeEventListener("resize",v),window.removeEventListener("orientationchange",v)}},[]);const[Z,wt]=k.useState(()=>typeof window<"u"&&window.matchMedia(mu).matches);k.useEffect(()=>{const v=window.matchMedia(mu),L=()=>wt(v.matches);return L(),v.addEventListener("change",L),()=>v.removeEventListener("change",L)},[]);const Ue=k.useRef(null),Me=k.useRef(null),Ot=k.useRef(null),qe=k.useRef(null),[pn,rr]=k.useState(0),[Vt,Ln]=k.useState(0),[nn,fn]=k.useState(0),[Ze,Gt]=k.useState(0),[Pt,On]=k.useState(0),[Y,Ce]=k.useState(Nu),U=!W&&!_&&pn>=yw,re=!Z&&!W,ve=re&&K,Re=ve&&U,Je=!Re||se,V=re&&pn>0&&pn*Ne.w-24<Y1;k.useEffect(()=>{if(typeof ResizeObserver>"u")return;const v=new ResizeObserver(L=>{for(const F of L){const J=F.target.getBoundingClientRect();if(F.target===Ue.current){rr(F.target.offsetWidth);const ee=s.current,oe=X.current;if(ee&&oe){const bt=su(oe),Oe=Qs(ee,oe),ht=bt.x+Oe.x,He=ht+Oe.w,nt=Au-ht,ut=Au-(window.innerWidth-He);Ce(Math.max(Nu,Math.round(Math.max(nt,ut))))}}else if(F.target===qe.current||F.target===s.current){const ee=fw(qe.current,s.current);ee>0&&Gt(ee)}else if(F.target===Ot.current){fn(Math.round(J.height));const ee=F.target,oe=getComputedStyle(ee);On(ee.clientWidth-(parseFloat(oe.paddingLeft)||0)-(parseFloat(oe.paddingRight)||0))}else F.target===Me.current&&Ln(Math.round(J.height))}});return Ue.current&&v.observe(Ue.current),Me.current&&v.observe(Me.current),Ot.current&&v.observe(Ot.current),qe.current&&v.observe(qe.current),s.current&&v.observe(s.current),()=>v.disconnect()},[Z,U,_,m]),k.useEffect(()=>{(!_||Z)&&Gt(0)},[_,Z]);const X=k.useRef(null),et=k.useRef(null),Ve=Z?Wi.portrait:Wi.wide,[j,xe]=k.useState(null),yt=k.useRef(j);yt.current=j,k.useEffect(()=>{const v=X.current,L=Ue.current;if(!v||!L)return;const F=()=>{const ee=Qs(L,v);if(ee.w<2||ee.h<2)return;const oe={x:ee.x+ee.w*ke.left,y:ee.y+ee.h*ke.top,w:ee.w*ke.width,h:ee.h*ke.height},bt=su(v),Oe=s.current?Qs(s.current,v):{x:0,y:0},ht={x:-Yo,y:-Yo,w:v.clientWidth+Yo*2,h:v.clientHeight+Yo*2},He=oe.x+oe.w*(re?K1:.5),nt={frame:_1(Ve,oe,ht,He,re?R1:void 0),pad:{w:bt.w,h:bt.h},stage:{x:Oe.x,y:Oe.y},hero:He-(oe.x+oe.w/2)},ut=yt.current,on=(us,ps)=>Math.abs(us-ps)<.5;ut&&on(ut.frame.bg.x,nt.frame.bg.x)&&on(ut.frame.bg.y,nt.frame.bg.y)&&on(ut.frame.bg.w,nt.frame.bg.w)&&on(ut.pad.w,nt.pad.w)&&on(ut.pad.h,nt.pad.h)&&on(ut.stage.x,nt.stage.x)&&on(ut.stage.y,nt.stage.y)||(yt.current=nt,xe(nt))};F(),window.addEventListener("resize",F);let J=null;return typeof ResizeObserver<"u"&&(J=new ResizeObserver(F),J.observe(v),J.observe(L)),()=>{window.removeEventListener("resize",F),J==null||J.disconnect()}},[Z,U,Vt,nn,Y,Ve,re]);const[we,mn]=k.useState(()=>typeof window<"u"&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches),rn=k.useRef(null);k.useEffect(()=>{if(!we)return;const v=X.current,L=rn.current;if(!v)return;const F=s.current,J=et.current;let ee=0,oe=!1,bt=!1,Oe=iu(Za,0);const ht=It=>{L&&(L.style.opacity=String(Math.max(0,1-It/y0)));const Rc=A1(Oe,iu(Za,It),ad);Oe=Rc,v.style.setProperty("--vend-tl",Rc.toFixed(4)),v.style.setProperty("--vend-neon",It<Xs?"0":String(Math.min(1,(It-Xs)/(qa-Xs))));const im=It<=qa?0:L1(T1,Math.min(1,(It-qa)/b0)),_c=It-(tu-nu),sm=Math.max(0,Math.min(1,_c/nu));v.style.setProperty("--vend-open-ui",String(sm));const Er=yt.current;if(Er){const Nc=O1(Er.frame,Er.pad,im);J&&(J.style.transform=lu(Nc,0,0));const lm=1-Math.max(0,Math.min(1,_c/m1));F&&(F.style.transform=lu(Nc,Er.stage.x,Er.stage.y,Er.hero*lm))}},He=()=>{oe||(oe=!0,cancelAnimationFrame(ee),window.removeEventListener("pointerdown",He,!0),window.removeEventListener("keydown",He,!0),L&&(L.style.opacity="0",L.style.pointerEvents="none"),J&&(J.style.transform="translateZ(0)"),F&&(F.style.transform="translateZ(0)"),v.style.removeProperty("--vend-neon"),v.style.removeProperty("--vend-open-hint"),v.style.setProperty("--vend-tl","1"),v.style.setProperty("--vend-open-ui","1"),mn(!1))};let nt=0,ut=0;const on=It=>{if(nt+=Math.min(v1,Math.max(0,It-ut)),ut=It,ht(nt),nt>=tu){He();return}ee=requestAnimationFrame(on)};ht(0),window.addEventListener("pointerdown",He,!0),window.addEventListener("keydown",He,!0);const us=()=>{bt||oe||(ut=performance.now(),ee=requestAnimationFrame(on))};Promise.race([b1,new Promise(It=>setTimeout(It,Math.max(x1,k1)))]).then(us);const ps=window.setTimeout(()=>{bt||v.style.setProperty("--vend-open-hint","1")},E1);return v.style.setProperty("--vend-open-hint","0"),()=>{bt=!0,window.clearTimeout(ps),cancelAnimationFrame(ee),window.removeEventListener("pointerdown",He,!0),window.removeEventListener("keydown",He,!0)}},[we]),k.useEffect(()=>{if(we||t)return;const v=X.current;if(!v)return;let L=0,F=0;const J=()=>{const ee=performance.now(),oe=bt=>{const Oe=bt-ee;let ht=0;Oe<Ra?ht=ou*(Oe/Ra):Oe<Ra+Ys&&(ht=ou*(1-(Oe-Ra)/Ys)),v.style.setProperty("--vend-tl",(1-ht).toFixed(4)),Oe<Ra+Ys?L=requestAnimationFrame(oe):(v.style.setProperty("--vend-tl","1"),F=window.setTimeout(J,au))};L=requestAnimationFrame(oe)};return v.style.setProperty("--vend-tl","1"),F=window.setTimeout(J,au),()=>{window.clearTimeout(F),cancelAnimationFrame(L),v.style.setProperty("--vend-tl","1")}},[we,t]),k.useEffect(()=>{U||(A([]),Se(null))},[U]),k.useEffect(()=>{(m==="vending"||m==="settled")&&(A([]),Se(null)),m==="ready"&&P(null)},[m]),k.useEffect(()=>{m==="vending"&&D(!1),(m==="vending"||m==="settled")&&r(!1)},[m]);const _e=zr.length,[dt,an]=k.useState(0),kr=(dt%_e+_e)%_e,gn=v=>{f(v),e.setTier(v),A([]),Se(null)},he=v=>{if(v===p||m==="vending")return;let F=zr.indexOf(v)-kr;F>_e/2&&(F-=_e),F<-_e/2&&(F+=_e),an(dt+F),gn(v)},tt=v=>{if(m==="vending")return;const L=zr[((dt+v)%_e+_e)%_e];an(dt+v),gn(L)};k.useEffect(()=>{const v=L=>{if(L.key==="Escape"){r(!1);return}const F=L.target;F&&/^(INPUT|SELECT|TEXTAREA)$/.test(F.tagName)||(L.key==="ArrowLeft"?tt(-1):L.key==="ArrowRight"&&tt(1))};return window.addEventListener("keydown",v),()=>window.removeEventListener("keydown",v)},[dt,m]),k.useEffect(()=>{const v=L=>{if(!U||m!=="ready"||n||L.metaKey||L.ctrlKey||L.altKey)return;const F=L.target;if(F&&/^(INPUT|SELECT|TEXTAREA)$/.test(F.tagName))return;const J=L.key.toUpperCase(),ee=$r.indexOf(J);if(ee>=0){L.preventDefault(),st(ee);return}const oe=Number(L.key);Number.isInteger(oe)&&oe>=1&&oe<=yn&&ie!==null&&(L.preventDefault(),lt(oe-1))};return window.addEventListener("keydown",v),()=>window.removeEventListener("keydown",v)},[U,m,ie,B,T,n]);const Ge=h.phase.kind==="settled"?h.phase.outcome:null,ct=Ge!==null&&E&&!t&&!C&&Ge.packs.length>0,hc=ct&&Ge?h.balanceLamports-Ge.totalPayoutLamports:h.balanceLamports,uc=ct?h.history.slice(1):h.history,pc=uw(h.balanceLamports,h.selectedTier),fc=Ge===null?0:ct?_0:R0,ar=k.useMemo(()=>h.phase.kind==="settled"?h.phase.outcome.packs:h.dispensed,[h]),ss=k.useRef(null),[Co,em]=k.useState(0);k.useEffect(()=>{const v=ss.current;if(!v||typeof ResizeObserver>"u")return;const L=()=>{const J=ss.current;if(!J)return;const ee=getComputedStyle(J),oe=J.clientWidth-(parseFloat(ee.paddingLeft)||0)-(parseFloat(ee.paddingRight)||0),bt=parseFloat(ee.columnGap||ee.gap)||0;let Oe=0;for(const He of Array.from(J.querySelectorAll(".vend-chip")))Oe=Math.max(Oe,He.offsetWidth);if(oe<=0||Oe<=0)return;const ht=Math.max(1,Math.floor((oe+bt)/(Oe+bt)));em(He=>He===ht?He:ht)};L();const F=new ResizeObserver(L);return F.observe(v),()=>F.disconnect()},[m,_,Z,ar.length]);const mc=k.useMemo(()=>Co>0&&ar.length>Co?ar.slice(-Co):ar,[ar,Co]),ls=h.phase.kind==="settled"?h.phase.outcome.packCount:h.packCount,ds=m!=="settled"&&ar.length>0||m==="ready"&&U&&!Re||m==="vending"||_,tm=m==="ready"&&!ds,cs=c.jsx("button",{type:"button",onClick:()=>r(v=>!v),disabled:m==="settled","aria-label":"How it works","aria-expanded":n,className:"vend-hwkey",style:{...bn,borderRadius:22,fontSize:16,color:"var(--sk-ink)",opacity:m==="settled"?.4:1},children:"?"}),nm=zr.map(v=>c.jsxs("div",{className:"vend-console-key",children:[c.jsx("span",{"aria-hidden":!0,className:"vend-console-lamp",style:{background:p===v?F1:A0,boxShadow:p===v?j1:B1}}),c.jsx(Ar,{onClick:()=>he(v),active:p===v,disabled:m==="vending",children:v.toUpperCase()})]},v)),rm=c.jsxs(c.Fragment,{children:[c.jsx("span",{className:"vend-cap-line",children:Fa[p]}),c.jsx("span",{className:"vend-sep-vh",children:" · "}),c.jsxs("span",{className:"vend-cap-line",children:[`1 IN ${fr[p]}`,c.jsx("span",{className:"vend-cap-long",children:" VENDS GOLD"}),` · UP TO ${Zt(jt[p]).replace(".00x","x")}`]})]}),hs=c.jsxs(Ar,{onClick:()=>R(v=>!v),active:E,ariaLabel:"Toggle pack-rip cutscene",grow:!0,children:["CUTSCENE · ",E?"ON":"OFF"]}),gc=c.jsx("button",{type:"button",className:"vend-cta",onClick:()=>{m==="vending"?e.skipReveal():(P(Pu(T,h.packCount)),e.vendPacks())},disabled:m!=="vending"&&!e.canVend,style:(()=>{const v=m==="vending"||e.canVend;return{...bn,fontSize:16,fontWeight:800,letterSpacing:"0.1em",padding:"16px 0",display:"flex",alignItems:"center",justifyContent:"center",gap:4,borderColor:"var(--sk-line)",background:v?id:`linear-gradient(180deg, ${S0} 0, rgba(255,255,255,0) 3px), linear-gradient(180deg, var(--sk-face) 0%, var(--sk-lo) 100%)`,boxShadow:v?["0 0 0 2px var(--sk-accent)","0 0 16px var(--sk-accent-dim)",`inset 0 1.5px 0 ${T0}`,"inset 0 0 0 1px rgba(255,255,255,0.20)","inset 0 -5px 6px var(--sk-shade)",`0 ${zt+1}px 0 var(--sk-cap-edge)`,`0 ${zt+2}px 0 var(--sk-line)`,`0 ${zt+4}px 10px var(--sk-cap-contact)`].join(", "):["inset 0 1.5px 0 rgba(255,255,255,0.55)","inset 0 -3px 4px var(--sk-shade)",`0 ${zt}px 0 var(--sk-cap-edge)`,`0 ${zt+1}px 0 var(--sk-line)`,`0 ${zt+2}px 6px var(--sk-cap-contact)`].join(", "),color:v?"var(--sk-ink)":"var(--sk-ink-soft)",opacity:v?1:.72}})(),children:m==="vending"?c.jsxs("span",{className:"vend-cta-label",children:[c.jsx("span",{className:"vend-cta-phrase",children:"SKIP"}),c.jsx("span",{className:"vend-cta-sep",children:" · "}),c.jsx("span",{className:"vend-cta-phrase",children:"SHOW ALL PACKS"})]}):c.jsxs(c.Fragment,{children:[c.jsxs("span",{className:"vend-balance vend-cta-label",children:[c.jsx("span",{className:"vend-cta-phrase",children:`VEND ${h.packCount} PACK${h.packCount>1?"S":""}`}),c.jsx("span",{className:"vend-cta-sep",children:" · "})]}),c.jsx(Zo,{size:16,lamports:e.totalCostLamports,avail:"row"})]})}),vc=m==="ready"&&e.totalCostLamports>0n&&e.totalCostLamports>h.balanceLamports,xc="TOTAL EXCEEDS BALANCE · LOWER PACKS OR PRICE",wc=()=>{const v=x.current;if(v===null)return;const L=s1(v);L!==null&&e.setWager(L),w(null)},yc=c.jsxs("div",{className:"vend-stepper-row",style:{display:"flex",gap:8,alignItems:"center"},children:[c.jsx(Ar,{onClick:()=>{const v=h.wagerPerPackLamports,L=[...rd].reverse().find(F=>F<v);L&&e.setWager(L)},disabled:m==="vending",ariaLabel:"Lower pack price",children:"−"}),c.jsx("input",{type:"text",inputMode:"decimal","aria-label":"Pack price",value:u??be(h.wagerPerPackLamports),disabled:m==="vending",className:"vend-priceinput",autoComplete:"off",spellCheck:!1,style:eu,onFocus:v=>{w(be(h.wagerPerPackLamports)),v.currentTarget.select()},onChange:v=>w(v.target.value),onKeyDown:v=>{v.key==="Enter"?(v.preventDefault(),wc(),v.currentTarget.blur()):v.key==="Escape"&&(v.stopPropagation(),w(null),v.currentTarget.blur())},onBlur:wc}),c.jsx(Ar,{onClick:()=>{const v=h.wagerPerPackLamports,L=rd.find(F=>F>v);L&&e.setWager(L)},disabled:m==="vending",ariaLabel:"Raise pack price",children:"+"})]}),am=Z||V?"count":"short",bc=c.jsxs("div",{className:"vend-stepper-row",style:{display:"flex",gap:8,alignItems:"center"},children:[c.jsx(Ar,{onClick:()=>e.setPackCount(h.packCount-1),disabled:m==="vending"||h.packCount<=ji,ariaLabel:"Fewer packs",children:"−"}),c.jsx("select",{"aria-label":"Packs this vend",value:h.packCount,onChange:v=>e.setPackCount(Number(v.target.value)),disabled:m==="vending",className:"vend-select",style:eu,children:Array.from({length:dn},(v,L)=>L+1).map(v=>c.jsx("option",{value:v,style:l1,children:am==="count"?`${v}`:`${v} PACK${v>1?"S":""}`},v))}),c.jsx(Ar,{onClick:()=>e.setPackCount(h.packCount+1),disabled:m==="vending"||h.packCount>=dn,ariaLabel:"More packs",children:"+"})]}),Ro=T.map(Jl);ie!==null&&Ro.push(`${$r[ie]}_`);const kc=c.jsx("span",{className:`vend-led${Ro.length>0?"":" is-empty"}`,role:"status","aria-label":"Slot codes entered",children:Ro.length>0?Ro.join(" · "):m==="ready"?"ENTER CODE":"· · ·"}),Ec=c.jsxs("span",{className:"vend-code-count",children:[T.length,"/",B]}),Sc=c.jsx("button",{type:"button",className:"vend-key vend-key-clear",onClick:xt,disabled:m!=="ready"||T.length===0&&ie===null,"aria-label":"Clear slot codes",children:"CLEAR"}),Tc=c.jsx("span",{className:"vend-codehint",children:Re?c.jsxs(c.Fragment,{children:[c.jsx("span",{className:"vend-nb",children:"pick where your packs come from"}),c.jsx("span",{className:"vend-sep-vh",children:" · "}),c.jsx("span",{className:"vend-nb",children:"your odds are the same either way"})]}):"pick where your packs come from · your odds are the same either way"}),om=Re||Pt<=0?yn:Math.max(0,Math.min(yn,Math.floor((Pt-($r.length*In+($r.length-1)*Mn+Eu)+Mn)/(In+Mn)))),Cc=c.jsxs("div",{className:"vend-keypad",children:[$r.map((v,L)=>c.jsx("button",{type:"button",className:"vend-key vend-key-row",onClick:()=>st(L),"aria-label":`Shelf ${v}`,"aria-pressed":ie===L,disabled:m!=="ready",children:v},v)),c.jsx("span",{"aria-hidden":!0,className:"vend-keypad-gap"}),Array.from({length:om},(v,L)=>c.jsx("button",{type:"button",className:"vend-key vend-key-col",onClick:()=>lt(L),"aria-label":`Column ${L+1}`,disabled:m!=="ready"||ie===null,children:L+1},L))]});return W?c.jsxs("div",{className:"vend-rotate-gate",role:"alert",children:[c.jsx("style",{children:`
          .vend-rotate-gate { position: fixed; inset: 0; z-index: 90; display: flex;
            flex-direction: column; align-items: center; justify-content: center;
            padding: 20px; text-align: center;
            background:
              radial-gradient(120% 90% at 50% 38%, rgba(61,220,151,0.07) 0%, rgba(0,0,0,0) 62%),
              linear-gradient(180deg, #0e1116 0%, #07090d 100%);
            color: ${b.cream}; }
          .vend-rotate-plate { position: relative; display: flex; flex-direction: column;
            align-items: center; gap: 12px; padding: 16px 22px 18px; border-radius: 14px;
            max-width: 360px;
            background: linear-gradient(180deg, ${b.creamHi} 0%, ${b.cream} 46%, ${b.creamLo} 100%);
            border: 2px solid ${b.inkLine};
            box-shadow: inset 0 2px 0 rgba(255,255,255,0.85), inset 0 -3px 4px rgba(120,108,84,0.42),
              0 4px 0 ${b.creamDeep}, 0 10px 26px rgba(0,0,0,0.55); }
          .vend-rotate-screw { position: absolute; width: 9px; height: 9px; border-radius: 50%;
            background:
              linear-gradient(90deg, rgba(0,0,0,0) 42%, ${b.inkLine} 42%, ${b.inkLine} 58%, rgba(0,0,0,0) 58%),
              linear-gradient(150deg, #FFFCF2 0%, ${b.creamLo} 62%, ${b.creamDeep} 100%);
            box-shadow: inset 0 0 0 1px rgba(23,25,28,0.55), 0 1px 1px rgba(255,255,255,0.6); }
          .vend-rotate-screw.is-l { left: 8px; top: 8px; }
          .vend-rotate-screw.is-r { right: 8px; top: 8px; }
          .vend-rotate-mark { font-family: "Geist", system-ui, sans-serif; font-weight: 800;
            font-size: 15px; letter-spacing: 0.26em; color: ${b.inkText};
            padding: 3px 12px; border-radius: 6px; border: 1.5px solid ${b.inkLine};
            background: linear-gradient(180deg, #14171d 0%, #090b0e 100%);
            color: ${b.cream}; box-shadow: inset 0 2px 5px rgba(0,0,0,0.8); }
          /* The glyph is a PORTRAIT phone (that is the destination, so that is
             what it shows) with the turn drawn around it in amber. */
          .vend-rotate-glyph { position: relative; width: 92px; height: 74px; }
          .vend-rotate-phone { position: absolute; left: 50%; top: 50%;
            transform: translate(-50%, -50%); width: 40px; height: 64px;
            border: 3px solid ${b.inkText}; border-radius: 8px;
            background: linear-gradient(180deg, #14171d 0%, #090b0e 100%); }
          .vend-rotate-phone::after { content: ''; position: absolute; left: 50%; bottom: 5px;
            width: 14px; height: 3px; border-radius: 2px; background: ${b.cream};
            transform: translateX(-50%); }
          .vend-rotate-arc { position: absolute; inset: 0;
            border: 3px solid transparent; border-top-color: ${b.amber};
            border-right-color: ${b.amber}; border-radius: 50%;
            transform: rotate(-28deg); opacity: 0.9; }
          .vend-rotate-arrow { position: absolute; right: 4px; top: 26px;
            width: 0; height: 0; border-left: 7px solid transparent;
            border-right: 7px solid transparent; border-top: 9px solid ${b.amber}; }
          .vend-rotate-title { font-family: "Geist", system-ui, sans-serif; font-weight: 800;
            font-size: 17px; letter-spacing: 0.05em; color: ${b.inkText}; }
          .vend-rotate-body { font-family: "Geist Mono", ui-monospace, monospace; font-size: 12px;
            line-height: 18px; letter-spacing: 0.02em; color: ${b.inkSoft}; max-width: 300px; }
          .vend-rotate-hair { width: 44px; height: 2px; border-radius: 1px;
            background: ${b.cyan}; box-shadow: 0 0 8px ${b.cyanDim}; }
        `}),c.jsxs("div",{className:"vend-rotate-plate",children:[c.jsx("span",{"aria-hidden":!0,className:"vend-rotate-screw is-l"}),c.jsx("span",{"aria-hidden":!0,className:"vend-rotate-screw is-r"}),c.jsx("span",{className:"vend-rotate-mark",children:"AUTOMAT"}),c.jsxs("span",{"aria-hidden":!0,className:"vend-rotate-glyph",children:[c.jsx("span",{className:"vend-rotate-arc"}),c.jsx("span",{className:"vend-rotate-phone"}),c.jsx("span",{className:"vend-rotate-arrow"})]}),c.jsx("div",{className:"vend-rotate-title",children:"TURN YOUR PHONE UPRIGHT"}),c.jsxs("div",{className:"vend-rotate-body",children:["AUTOMAT needs a taller screen than this one. Rotate to portrait and the machine is back, exactly"," ","where"," ","you"," ","left"," ","it."]}),c.jsx("span",{"aria-hidden":!0,className:"vend-rotate-hair"})]})]}):c.jsxs("div",{ref:X,className:`vend-root${we?" vend-opening":""}${re?" vend-attached":""}${ve?" vend-wide":""}`,style:{"--tier-led":Mt[y].led,"--room-scrim-near":k0(Mt[y].scrim),"--room-scrim-far":E0(Mt[y].scrim),"--room-glow":Mt[y].glow,"--tier-panel":`url("./skin/panel-${y}.png")`,"--tier-plaque-top":Ft[y].plaqueTop,"--tier-plaque-bottom":Ft[y].plaqueBottom,"--tier-key-top":Ft[y].keyTop,"--tier-key-bottom":Ft[y].keyBottom,"--tier-frame":Ft[y].frame,"--tier-label":Ft[y].label,"--sk-face":te[y].face,"--sk-hi":te[y].hi,"--sk-lo":te[y].lo,"--sk-deep":te[y].deep,"--sk-line":te[y].line,"--sk-ink":te[y].ink,"--sk-ink-soft":te[y].inkSoft,"--sk-accent":te[y].accent,"--sk-accent-dim":te[y].accentDim,"--sk-shade":te[y].shade,"--sk-screw-hi":te[y].screwHi,"--sk-screw-lo":te[y].screwLo,"--sk-well-rim":te[y].wellRim,"--sk-cap-edge":te[y].capEdge,"--sk-cap-contact":te[y].capContact,"--vend-arrow-inset":`${Y}px`,...Vt>0?{"--vend-strip":`${Vt}px`}:null,"--vend-panel-h":!Z&&U&&!Re&&nn>0?`${nn+8}px`:"0px","--vend-legal-h":`${Ze}px`,minHeight:"100dvh",boxSizing:"border-box",position:"relative",background:["radial-gradient(120% 95% at 50% 45%, rgba(0,0,0,0) 58%, rgba(4,5,8,0.55) 100%)",`radial-gradient(460px 260px at 50% 8%, ${Mt[y].spillTop} 0%, rgba(0,0,0,0) 70%)`,`radial-gradient(760px 240px at 50% 86%, ${Mt[y].spillBottom} 0%, rgba(0,0,0,0) 62%)`,`radial-gradient(1100px 760px at 50% 46%, #0d1119 0%, ${b.room} 58%, #050609 100%)`].join(", "),color:b.text,fontFamily:b.sans,display:"flex",justifyContent:"center",padding:"28px 16px 40px"},children:[c.jsx("div",{ref:et,"aria-hidden":!0,className:"vend-roomcam",style:{position:"absolute",inset:0,transformOrigin:"0 0",pointerEvents:"none"},children:j?c.jsxs("div",{style:{position:"absolute",left:j.frame.bg.x,top:j.frame.bg.y,width:j.frame.bg.w,height:j.frame.bg.h,backgroundImage:`url(${Ve.src})`,backgroundSize:"100% 100%",backgroundRepeat:"no-repeat"},children:[c.jsx("div",{style:{position:"absolute",inset:0,background:N1(j.frame)}}),c.jsx("div",{style:{position:"absolute",left:j.frame.niche.x-j.frame.bg.x-j.frame.niche.w*.4,top:j.frame.niche.y-j.frame.bg.y-j.frame.niche.h*.3,width:j.frame.niche.w*1.8,height:j.frame.niche.h*1.8,background:"radial-gradient(50% 46% at 50% 50%, var(--room-glow) 0%, rgba(0,0,0,0) 70%)"}}),c.jsx("div",{className:"vend-tl-dark",style:{position:"absolute",inset:0,background:`rgba(8,10,14,${g1})`}}),c.jsx("div",{style:{position:"absolute",left:j.frame.body.x-j.frame.bg.x-j.frame.body.w*.45,top:j.frame.body.y-j.frame.bg.y+j.frame.body.h-j.frame.body.h*.1,width:j.frame.body.w*1.9,height:j.frame.body.h*.3,background:"radial-gradient(50% 50% at 50% 42%, rgba(255,196,124,0.20) 0%, rgba(255,180,110,0.09) 46%, rgba(0,0,0,0) 72%)"}}),c.jsx("div",{className:"vend-tl-pool",style:{position:"absolute",left:j.frame.niche.x-j.frame.bg.x,top:j.frame.niche.y-j.frame.bg.y-j.frame.niche.h*.14,width:j.frame.niche.w,height:j.frame.niche.h*1.14,background:`radial-gradient(58% 62% at 50% 8%, ${C1} 0%, rgba(255,190,110,0.12) 44%, rgba(0,0,0,0) 74%)`}}),c.jsx("div",{"aria-hidden":!0,style:{position:"absolute",inset:0,pointerEvents:"none",background:[`linear-gradient(to right, ${b.room} 0%, rgba(7,9,13,0) ${Ha}%, rgba(7,9,13,0) ${100-Ha}%, ${b.room} 100%)`,`linear-gradient(to bottom, ${b.room} 0%, rgba(7,9,13,0) ${Ha}%, rgba(7,9,13,0) ${100-Ha}%, ${b.room} 100%)`].join(", ")}})]}):c.jsx("div",{style:{position:"absolute",inset:0,backgroundImage:`url(${Ve.src})`,backgroundSize:d1,backgroundPosition:c1,backgroundRepeat:"no-repeat"}})}),we&&c.jsx("div",{"aria-hidden":!0,className:"vend-openfade",ref:rn}),we&&c.jsxs("div",{"aria-hidden":!0,className:"vend-skiphint",children:[c.jsx("span",{className:"vend-skiphint-tap",children:"TAP TO SKIP"}),c.jsx("span",{className:"vend-skiphint-click",children:"CLICK TO SKIP"})]}),c.jsx("style",{children:`
        /* ── R6 · THE ROOT NEVER SCROLLS, AND HAS NO SCROLLPORT TO SCROLL ──
           autisk r4 finding 4: with \`overflow: hidden\` the root is still a
           SCROLL CONTAINER — it just has no scrollbar. Measured on HEAD, its
           scrollTop was drivable to 47 (1366x768), 51 (360x740), 52 (393x852)
           and 105 (1440x900), which is exactly what a browser's own
           \`scrollIntoView\` does when focus lands on something near the clipped
           edge: the whole scene slides and never slides back.
           \`overflow: clip\` clips identically but creates NO scrollport at all,
           so scrollTop is not a thing that exists. The \`hidden\` line before it
           is the fallback for engines without \`clip\` — an unknown value is
           dropped and the earlier declaration stands.
           It lives here rather than inline because an inline style object can
           only carry one value per property. */
        .vend-root {
          overflow: hidden;
          overflow: clip;
        }
        /* ── R7 · THE SKIN EASE, REGISTERED (blocker 1) ───────────────────
           See SKIN_COLOR_VARS. Each var becomes a real <color> to the
           animation engine, so every gradient stop that reads it interpolates
           instead of swapping. The transition is declared HERE, on the element
           that owns the inline values, and inheritance carries the
           interpolated value down to every skinned surface in one pass. */
        ${uu.map(([v,L])=>`@property ${v} { syntax: '<color>'; inherits: true; initial-value: ${L}; }`).join(`
        `)}
        .vend-root {
          transition: ${uu.map(([v])=>`${v} ${W1}ms ${U1}`).join(", ")};
        }
        @media (prefers-reduced-motion: reduce) {
          .vend-root { transition: none; }
        }
        /* ── INK HARDWARE (SPEC-INKHW-0901 B) ─────────────────────────────
           Tim's law 1: a player must see what is pressable. Every key on this
           console is a cream cap standing 3px proud of its plate on a hard
           ink-shadow underside; pressing it COLLAPSES that underside and drops
           the cap onto the plate, which is the same thing a real key does. The
           transition is 60ms so the press reads as mechanical contact and not
           as an animation, and it is a module-const duration (RG-C5) that is
           identical for every key and every value.
           .vend-hwkey covers the SmallBtn family; .vend-key (code keypad),
           .vend-cta and the steppers carry the same rule so there is exactly
           ONE press behaviour on the machine. */
        .vend-hwkey:active:not(:disabled),
        .vend-key:active:not(:disabled),
        .vend-cta:active:not(:disabled) {
          transform: translateY(${cu}px);
          box-shadow: ${M1} !important;
          filter: brightness(0.955);
        }
        /* R7 · nit (d). See CTA_LINE_PX. */
        .vend-cta { line-height: ${dd}px; }
        .vend-cta .vend-ledwell { line-height: ${hu}px; }
        .vend-hwkey, .vend-key, .vend-cta, .vend-collect {
          /* PRESS only, 60ms (Tim's law 1: a key must read as mechanical
             contact, not as an animation). The 700ms skin half of this
             declaration is GONE in R7: it never eased anything (the caps are
             gradients), and now that --sk-* is a registered <color> that eases
             on the root, leaving color/background/border-color 700ms here
             would restart a fresh 700ms transition on every frame the variable
             moved and smear the change well past its own clock. One ease, one
             owner. */
          transition: transform 60ms linear, box-shadow 60ms linear, filter 60ms linear;
        }
        /* COLLECT presses too, in the dark register of the receipt it sits on. */
        .vend-collect:active:not(:disabled) {
          transform: translateY(${cu}px);
          box-shadow:
            inset 0 2px 5px rgba(0,0,0,0.6),
            0 1px 0 rgba(0,0,0,0.9),
            0 2px 4px rgba(0,0,0,0.55),
            0 0 12px rgba(0,240,255,0.16) !important;
          filter: brightness(0.94);
        }
        /* The PRESS survives reduced motion — it is state, not decoration.
           Only its 60ms clock goes, so the cap sinks on the same frame. */
        @media (prefers-reduced-motion: reduce) {
          .vend-hwkey, .vend-key, .vend-cta, .vend-collect { transition: none; }
        }
        /* Corner screw: a cream fastener with an ink slot, seated in a shallow
           counterbore. Two per plate, no more. */
        .vend-screw {
          width: 9px;
          height: 9px;
          border-radius: 50%;
          background:
            linear-gradient(90deg, rgba(0,0,0,0) 42%, var(--sk-line) 42%, var(--sk-line) 58%, rgba(0,0,0,0) 58%),
            linear-gradient(150deg, var(--sk-screw-hi) 0%, var(--sk-lo) 62%, var(--sk-screw-lo) 100%);
          box-shadow: inset 0 0 0 1px rgba(23,25,28,0.55), 0 1px 1px rgba(255,255,255,0.6);
          pointer-events: none;
        }
        /* The one ink doodle per plate: the mural's tally marks, at texture
           strength. Decorative, static, and pointer-transparent. */
        .vend-doodle {
          position: absolute;
          right: 9px;
          bottom: 6px;
          width: 19px;
          height: 10px;
          opacity: 0.13;
          pointer-events: none;
          background:
            linear-gradient(115deg, rgba(0,0,0,0) 44%, var(--sk-ink) 44%, var(--sk-ink) 53%, rgba(0,0,0,0) 53%),
            repeating-linear-gradient(90deg, var(--sk-ink) 0 1.5px, rgba(0,0,0,0) 1.5px 6px);
        }
        /* R7 · nit (c): the help panel's close key sat on the plate's own
           amber top rail. Every OTHER card on the machine has its top padding
           trimmed on short folds (5px in compact landscape, 11px on a 900px
           desktop), and the key is centred in a 44px row that starts at that
           padding edge — so at 5px of padding the key's cap crossed the 3px
           lamp seam at y=5-8 instead of clearing it. The help card opts OUT of
           those trims: it is a viewport dialog, not a column card, its height
           is already capped at 86dvh with its own scroll, and the fold it is
           budgeted against is its own. 18px of top padding puts the key's top
           edge 10px below the seam at every viewport. */
        /* Two classes, so it beats the later media-query trims on .vend-card
           by SPECIFICITY rather than by source order — the exact trap this
           file logged in r5 (a media query adds no specificity). */
        .vend-card.vend-card-help { padding-top: 18px !important; }
        /* ── R8 · N3: THE SCROLL EDGE STOPS SLICING GLYPHS ─────────────────
           The help card is the one long scroller in the game and it cut its
           boundary line through the x-height: at 1366x768 the third line of
           "Fairness" was sawn in half by the card's bottom edge, which reads
           as a rendering fault rather than as "there is more below".
           Two parts, and they are sized against each other:
             · a ${Na}px fade at the bottom of the scroll box, so the
               boundary line dissolves instead of being chopped.
             · ${Js}px of bottom padding, deliberately LONGER
               than the fade (and longer than one 21px line), so once the
               player scrolls to the end the last line sits entirely clear of
               the faded band and is read at full ink.
           Both are module consts (RG-C5) and identical in every state.
           WHERE the mask goes is the whole finding. A mask applies to the
           ELEMENT, and the scroller used to be the CARD, so masking it
           dissolved the plate's bottom border, its two rivets and its corner
           radius along with the text: the card read as evaporating. A sticky
           pseudo-element inside the card was built next and measured wrong for
           a different reason — Chrome constrains a sticky child to its
           containing block's CONTENT box, so the fade parked exactly one
           padding's worth above the cut edge and the last line was STILL
           sliced, at full ink, under the border. So the scroller moved inward:
           .vend-help-scroll owns the overflow and the mask, and the card keeps
           its hardware. */
        .vend-help-scroll {
          flex: 1 1 auto;
          min-height: 0;
          overflow-y: auto;
          overscroll-behavior: contain;
          padding-bottom: ${Js}px;
          /* R16 · item 8. The card gives the copy 16px on the LEFT and this
             box gave it 0 on the right, so every line ran straight into the
             8px thumb with no gutter at all. 14px reads symmetrical against
             the card's own padding and leaves 6px of air to the thumb. */
          padding-right: ${iw}px;
          /* R10: faded at BOTH cut edges now (the header left the scroller, so
             the top edge is a real cut too), and the track is the card's own
             palette instead of the Windows system chrome — a grey native
             scrollbar down a cream enamel plate was the one piece of the panel
             that did not belong to the machine. */
          /* R12: NO scrollbar-width here. Chrome's rule is that a non-auto
             scrollbar-width (or scrollbar-color) makes it IGNORE the whole
             ::-webkit-scrollbar suite - so r11's thin bar was the platform's
             own thin bar, arrow BUTTONS and all, and one of those glyphs sat
             on the cream plate above the thumb (autisk). Measured both ways:
             with scrollbar-width the ::-webkit-scrollbar-button rule below has
             no effect; without it, the button boxes collapse to 0 and the
             track is ours. The standard properties are kept for engines that
             have no ::-webkit-scrollbar at all (Firefox), where there are no
             buttons to remove in the first place. */
          /* R11 — the TOP fade is CONDITIONAL. A fade exists to say "the
             text is cut here, there is more above/below it". At scrollTop 0
             nothing is cut at the top, so the fade was washing out the panel's
             first heading for no reason — autisk caught it on open, which is
             the one frame every player sees. The bottom fade is unconditional
             because the bottom edge really is a cut until you reach the end,
             and the last line is protected by ${Js}px of
             padding rather than by the mask. */
          -webkit-mask-image: linear-gradient(180deg, #000 0, #000 calc(100% - ${Na}px), rgba(0, 0, 0, 0) 100%);
          mask-image: linear-gradient(180deg, #000 0, #000 calc(100% - ${Na}px), rgba(0, 0, 0, 0) 100%);
        }
        .vend-help-scroll.is-scrolled {
          -webkit-mask-image: linear-gradient(180deg, rgba(0, 0, 0, 0) 0, #000 ${vu}px, #000 calc(100% - ${Na}px), rgba(0, 0, 0, 0) 100%);
          mask-image: linear-gradient(180deg, rgba(0, 0, 0, 0) 0, #000 ${vu}px, #000 calc(100% - ${Na}px), rgba(0, 0, 0, 0) 100%);
        }
        /* Rounded away: see HELP_OVERFLOW_ROUND_PX. */
        .vend-help-scroll.is-static { overflow-y: hidden; padding-right: 0; }
        .vend-help-scroll::-webkit-scrollbar { width: ${xu}px; }
        .vend-help-scroll::-webkit-scrollbar-track { background: transparent; }
        .vend-help-scroll::-webkit-scrollbar-thumb {
          /* R17 nit. Solid --sk-line is the same ink the card's own borders are
             drawn in, so the thumb read as a structural element of the panel
             rather than as a position indicator on it. Same token, 55% of it.
             The solid value stays as the first declaration for engines with no
             color-mix. */
          background: var(--sk-line);
          background: color-mix(in srgb, var(--sk-line) 55%, transparent);
          border-radius: ${xu/2}px;
        }
        /* The arrow buttons. A stepper glyph belongs to an OS chrome, not to
           an enamel plate on a vending machine. */
        .vend-help-scroll::-webkit-scrollbar-button {
          display: none;
          width: 0;
          height: 0;
        }
        @supports not selector(::-webkit-scrollbar) {
          .vend-help-scroll {
            scrollbar-width: thin;
            scrollbar-color: var(--sk-line) transparent;
          }
        }
        /* The header the ✕ hangs on: chrome above the scroller, on the card's
           own plate, with the same 18px the card's top padding gives it. */
        .vend-help-head { padding-bottom: 6px; }
        /* The footer the safer-gambling line hangs on: the card's own plate,
           above the scroller's mask, never scrolled. Ink-soft on cream is the
           pair every other secondary line on this panel already uses. */
        .vend-help-foot {
          flex: 0 0 auto;
          padding-top: 8px;
          margin-top: 2px;
          border-top: 1px solid var(--sk-line);
          font-family: ${b.mono};
          font-size: 12px;
          line-height: 16px;
          text-align: center;
          color: var(--sk-ink-soft);
        }
        /* ── R16 · item 5 · THE RECEIPT BODY IS A SCROLLER WE OWN ──────────
           At 1024x600 with twenty packs the receipt is 180px taller than the
           card that holds it, and until now it answered that with the
           PLATFORM's bar: 15px of Windows chrome down a dark plaque, a chip
           row sawn horizontally in half at the cut edge, and no fade at either
           end to say the cut was a cut (jesse r15, photographed).
           It gets exactly what the help panel already has and for the same
           reasons, so there is one idiom for "a scrolling region on this
           machine" rather than two: our own 8px thumb in the panel's palette,
           the ::-webkit-scrollbar-button boxes collapsed (a stepper arrow
           belongs to an OS, not to a bolted plaque), the standard properties
           kept behind @supports for engines that have no ::-webkit-scrollbar
           to style (Chrome IGNORES the whole webkit suite the moment a
           non-auto scrollbar-width is set — the r12 law), a fade at BOTH cut
           edges, and a bottom pad longer than the fade so the last row is
           fully opaque once the reader reaches it. */
        .vend-receipt-scroll {
          /* overflow lives HERE, not on the element: an inline style beats a
             class, so an inline overflow:auto would make .is-static a
             decoration. */
          overflow-y: auto;
          padding-right: ${el+6}px;
          padding-bottom: ${sw}px;
          -webkit-mask-image: linear-gradient(180deg, #000 0, #000 calc(100% - ${Rr}px), rgba(0,0,0,0) 100%);
          mask-image: linear-gradient(180deg, #000 0, #000 calc(100% - ${Rr}px), rgba(0,0,0,0) 100%);
        }
        /* The TOP fade only once there IS something above the cut edge (the
           r11 rule: at scrollTop 0 nothing is cut, and fading the eyebrow on
           the one frame every player sees is a defect, not a polish). */
        .vend-receipt-scroll.is-scrolled {
          -webkit-mask-image: linear-gradient(180deg, rgba(0,0,0,0) 0, #000 ${Rr}px, #000 calc(100% - ${Rr}px), rgba(0,0,0,0) 100%);
          mask-image: linear-gradient(180deg, rgba(0,0,0,0) 0, #000 ${Rr}px, #000 calc(100% - ${Rr}px), rgba(0,0,0,0) 100%);
        }
        /* A box that does not scroll is not a cut edge, so it is not faded and
           it does not reserve a bar. Same test the help panel uses. */
        .vend-receipt-scroll.is-static {
          overflow-y: hidden;
          padding-right: 0;
          -webkit-mask-image: none;
          mask-image: none;
        }
        .vend-receipt-scroll::-webkit-scrollbar { width: ${el}px; }
        .vend-receipt-scroll::-webkit-scrollbar-track { background: transparent; }
        .vend-receipt-scroll::-webkit-scrollbar-thumb {
          background: rgba(122, 134, 152, 0.55);
          border-radius: ${el/2}px;
        }
        .vend-receipt-scroll::-webkit-scrollbar-button { display: none; width: 0; height: 0; }
        @supports not selector(::-webkit-scrollbar) {
          .vend-receipt-scroll {
            scrollbar-width: thin;
            scrollbar-color: rgba(122, 134, 152, 0.55) transparent;
          }
        }
        /* ── THE LED WELL: every money digit on the console ─────────────── */
        .vend-ledwell {
          position: relative;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-family: "Geist Mono", ui-monospace, monospace;
          font-weight: 700;
          letter-spacing: 0.08em;
          color: ${b.amber};
          text-shadow: 0 0 7px ${b.amberGlow};
          background: linear-gradient(180deg, #090b0e 0%, ${b.well} 100%);
          border: 1.5px solid var(--sk-line);
          border-radius: 7px;
          padding: 2px 8px;
          box-shadow:
            inset 0 2px 5px rgba(0,0,0,0.8),
            inset 0 -1px 0 rgba(255,255,255,0.05),
            /* R14 · F7. A well reads as INSET because its dark face sits below
               a LIGHTER plate. On TIDE and STORM the plate is enamel and that
               reading is free; on OBSIDIAN the plate is black lacquer, the well
               is black, and the 0.55-alpha white underline was the only edge
               left — so the money readouts flattened into the panel.
               --sk-well-rim is the accent-only answer: a rim light on the
               well's inner edge, per skin, at the strength each material
               needs. It is a COLOUR in an existing shadow slot, so no geometry
               moves and the tier-diff stays 0.00. */
            inset 0 0 0 1px var(--sk-well-rim),
            0 1px 0 rgba(255,255,255,0.55),
            /* R18 · the well's BEZEL. The board seats every readout in a thin
               metal rim; on the build the well's dark face met the enamel with
               nothing between them, so the readouts read as holes CUT in the
               plate rather than as parts SET INTO it. One hairline of the cap's
               own edge tone is the whole difference, and at 1px it costs a
               quarter of the 4px totals gutter — measured, not guessed. */
            0 0 0 1px var(--sk-cap-edge);
          white-space: nowrap;
        }
        /* The coin plate is a piece of HARDWARE bolted beside the readout, not
           a character in it: it gets its own gap and sits outside the well's
           dark face, so at 15px the pair reads "digits, then a slot" instead
           of "digits, then a broken glyph" (caught on the first render). */
        /* ── R15 · N2 · THE AIR AROUND THE COIN SLOT IS STRUCTURAL NOW ──────
           The slot used to be absolutely positioned against the well's right
           edge with 26px of padding reserved for it, and that reservation is
           only a promise: the readout is white-space:nowrap inside a
           a flex: 1 1 auto; min-width: 0 well, so a balance too wide for the
           plate simply overflowed INTO the reserved strip. Measured at
           1024x600, "1000.00" ran 5.8px past its content box and left 2.67px
           between the last digit and the slot — under the 4px floor, and a
           bigger balance would have painted digits underneath the hardware.
           In FLOW the gap is a fact instead of a reservation: the slot is a
           flex item with a fixed margin, so the distance from the last digit is
           COIN_AIR_PX whatever the number is. Giving the 26px reservation back
           to the readout also buys the digits 18px, which is what turns the
           tightest fold from 5.8px of overflow into 12.2px of slack.
           The well's padding is now the plate's standard 8px on both sides, so
           BALANCE is spaced like TOTAL and MAX WIN (autisk's second half of the
           nit) instead of carrying a 26px hole nothing else has. */
        .vend-ledwell.has-coin { padding-right: 8px; }
        /* The BALANCE well's coin slot (the detail from the option-2 board):
           a milled cream plate with a dark mouth, seated in the well's right
           edge. Purely a material tell; it is not a control. */
        .vend-coinslot {
          position: relative;
          flex: 0 0 15px;
          margin-left: ${J1}px;
          width: 15px;
          height: 17px;
          border-radius: 3px;
          background: linear-gradient(150deg, var(--sk-screw-hi) 0%, var(--sk-face) 45%, var(--sk-lo) 100%);
          box-shadow: inset 0 0 0 1px var(--sk-line), 0 0 0 1px rgba(0,0,0,0.5);
        }
        /* The mouth: a milled diagonal slot with a lit lower lip. */
        .vend-coinslot::after {
          content: '';
          position: absolute;
          left: 50%;
          top: 50%;
          transform: translate(-50%, -50%) rotate(-24deg);
          width: 3px;
          height: 11px;
          border-radius: 2px;
          background: #05070a;
          box-shadow: 0 1px 0 rgba(255,255,255,0.55);
        }
        /* ── THE OPENING (SPEC-OPENING-0901) ──────────────────────────────
           --vend-tl  = how far the fluorescent tube is ON (0 dark, 1 lit)
           --vend-neon = the cabinet's own marquee/LED lighting during beat 1
           --vend-open-ui = the console + money strip fade of beat 2
           All three default to the LIT, FINISHED state, so a load with no
           opening (reduced motion) and the frame after the opening unmounts
           are literally the same styles. */
        .vend-tl-dark { opacity: calc(1 - var(--vend-tl, 1)); }
        .vend-tl-pool { opacity: var(--vend-tl, 1); }
        .vend-opening .vend-stage {
          /* The camera writes the SAME affine map onto the room wrapper and
             onto this element, which only holds if both measure from the same
             corner: origin 0 0, never the 50% 50% default. */
          transform-origin: 0 0;
          filter: brightness(calc(0.62 + 0.38 * var(--vend-tl, 1)))
                  saturate(calc(0.45 + 0.55 * var(--vend-neon, 1)));
        }
        .vend-opening .vend-controls,
        .vend-opening .vend-rail,
        .vend-opening .vend-topstrip,
        .vend-opening .vend-moneystrip,
        .vend-opening .vend-codepanel,
        .vend-opening .vend-arrow { opacity: var(--vend-open-ui, 1); }
        /* ── R14 · B3 · THE CONSOLE ARRIVES AS AN OPAQUE OBJECT ────────────
           It used to arrive the same way the arrows and the money strip do —
           an opacity ramp — and for those it is right: they are drawn over the
           ROOM, and a half-transparent control over a wall is a control fading
           in. The console is not over the room. It is over the turntable's
           third machine, and at --vend-open-ui .4 that machine's own SWOOBZ
           marquee read straight through the PRICE well: a cabinet visible
           inside a money readout (autisk r13 B3, M-ghost-console.png).
           No amount of tuning the ramp fixes that, because the ghost IS the
           ramp. So the console does not change its alpha at all — it is opaque
           in every frame it exists in — and what animates is HOW MUCH OF IT
           EXISTS: a wipe from the cabinet seam outward, which is also the only
           direction that tells the truth about the object (a side console is
           bolted ON, from the flank out).
           The bleed is what keeps the hand-over free: a clip-path is still
           clipping at inset(0), so at u = 1 the console's outer bevel shadow
           would be cut and would POP back the frame the .vend-opening class
           comes off. Every edge is pushed CONSOLE_WIPE_BLEED_PX outside the
           border box, and the right edge's travel is written over that same
           widened box, so u = 0 is exactly zero visible width and u = 1 is
           exactly the untouched element. */
        .vend-opening .vend-console,
        .vend-opening .vend-chassis-slab {
          opacity: 1;
          clip-path: inset(
            ${-Ca}px
            calc((1 - var(--vend-open-ui, 1)) * (100% + ${2*Ca}px) - ${Ca}px)
            ${-Ca}px
            ${-Ca}px
          );
        }
        /* ROUND-2 FIX (D1): the niche is sized off the cabinet's HEIGHT, so it
           is ~1.85x the cabinet's width — wide enough that the turntable's two
           BACK machines sat inside it during the wide beat and the alcove read
           as "three machines in one niche", which is not what the plate paints
           and not what the game is. The back machines are console furniture,
           not room: they now arrive on the SAME 400ms as the dashboard and the
           money strip, so the establishing shot shows ONE machine standing in
           the niche and the turntable reveals itself as the camera lands.
           .is-back's resting 0.85 is preserved as the multiplier, so nothing
           about the settled frame changes. All viewports, one rule. */
        .vend-opening .vend-carousel-item.is-back {
          opacity: calc(0.85 * var(--vend-open-ui, 1));
          /* The base class carries a 500ms opacity transition for turntable
             rotation; here the value is written every frame, so the
             transition would smear the fade past the dolly and then re-animate
             at hand-over. The rest state re-inherits it the moment the
             opening class is removed, at the same 0.85 it already holds. */
          transition: transform 700ms cubic-bezier(0.35, 0.9, 0.3, 1), filter 500ms ease;
        }
        .vend-openfade {
          position: fixed;
          inset: 0;
          z-index: 40;
          background: #05070a;
          pointer-events: auto;
        }
        /* The skip hint sits ABOVE the beat-0 black (z 41) so it is readable
           from OPEN_HINT_IN_MS on, while the fade is still lifting. Never a
           hit target: the whole screen already is one (.vend-openfade). */
        .vend-skiphint {
          position: fixed;
          right: max(14px, env(safe-area-inset-right, 0px));
          bottom: max(14px, env(safe-area-inset-bottom, 0px));
          z-index: 41;
          pointer-events: none;
          font-family: ${b.mono};
          font-size: 12px;
          font-weight: 600;
          letter-spacing: 0.18em;
          /* ── R4 · jesse YELLOW, second half ──────────────────────────────
             The hint's opacity was 1 for the whole opening and jesse still
             reported it "gone by 1.5s" — because it was a translucent grey
             word painted straight onto the room, and at 1700ms the room
             finishes lighting up. The type had been tuned against the beat-0
             BLACK and vanished the moment the tube struck, which is precisely
             the window in which the invisible shield is still swallowing
             presses. So it carries its own ground now: a dark pill in the
             console's own ink, one hairline, so it reads identically against
             the black fade, the lit cream niche and the marquee. It stays a
             quiet mono caption, not a button (pointer-events none — the whole
             screen is already the target). */
          color: rgba(232, 237, 244, 0.92);
          background: rgba(5, 7, 10, 0.72);
          border: 1px solid rgba(199, 207, 219, 0.22);
          border-radius: 999px;
          padding: 5px 11px 6px;
          text-shadow: 0 1px 3px rgba(0, 0, 0, 0.85);
          opacity: var(--vend-open-hint, 0);
          /* The fade the virtual clock used to ramp by hand. Module-const
             duration (RG-C5), and it now runs off a real-time timer so the
             hint keeps its authored 400ms arrival on a cold load. */
          transition: opacity ${S1}ms ease;
        }
        /* R4 · autisk nit: the copy has to match the POINTER, not the build.
           Default (and every touch surface) says TAP; a mouse/trackpad says
           CLICK. Both strings live in the DOM so the copy gate can read them;
           only one is ever displayed. Geist Mono 12px either way. */
        .vend-skiphint-click { display: none; }
        @media (hover: hover) {
          .vend-skiphint-tap { display: none; }
          .vend-skiphint-click { display: inline; }
        }
        @media (hover: none) {
          .vend-skiphint-tap { display: inline; }
          .vend-skiphint-click { display: none; }
        }
        @media (prefers-reduced-motion: reduce) {
          /* There is no opening to skip, so there is nothing to say. */
          .vend-skiphint { display: none; }
          .vend-skiphint { transition: none; }
        }
        @media (prefers-reduced-motion: reduce) {
          /* Belt and braces: even if the layer were ever mounted, it can never
             darken or hide anything for a reduced-motion player. */
          .vend-openfade { display: none; }
          .vend-tl-dark { opacity: 0; }
        }
        @keyframes vendChipPop {
          0% { opacity: 0; transform: translateY(10px) scale(0.85); }
          70% { opacity: 1; transform: translateY(-2px) scale(1.04); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }
        .vend-chip { opacity: 0; animation: vendChipPop 320ms cubic-bezier(0.22, 1.2, 0.36, 1) forwards; }
        /* R17 - item 1. The balancing cell is gone with the leftover it was
           balancing: the rows are planned, so there is no leftover. */
        @media (prefers-reduced-motion: reduce) {
          .vend-chip { animation: none; opacity: 1; }
        }
        /* -- THE ATTACHED SIDE CONSOLE (SPEC-INKHW D1) --------------------
           Tim, seeing the build: "de betting dashboard is niet hetzelfde als
           in de preview dat het echt aan de machine zit." It was a card column
           in the page gutter; option-2 draws a SIDE CABINET bolted to the
           cabinet's right flank, same top and bottom edge, its own screws, one
           shared plateau shadow, the two standing in the alcove as one object.

           So the console is not a column any more: it is an absolutely placed
           panel INSIDE the stage, positioned off --vend-cab (the cabinet
           canvas width) and the cabinet's own BODY fractions. Because both the
           cabinet and the console derive from that single number they cannot
           drift: the console's top edge IS the body's top edge and its bottom
           edge IS the body's bottom edge, at every viewport, with no
           measurement round-trip and nothing to re-sync on resize.

           The stage keeps its old track width (cabinet + 40) so the keypad
           panel underneath is exactly as wide as it was: the console does not
           cost the slot-code keypad a single pixel. The stage is pushed left
           by the console's own width instead, so that the PAIR, not the
           cabinet, is what is centred on screen and in the painted niche.

           z-index 7 puts it above the settled receipt (5) and the rip (6):
           those overlays cover the CABINET, which is the surface the round is
           playing out on, and leave the controls live, exactly as the old
           column did. */
        .vend-attached .vend-shell { display: flex; justify-content: center; align-items: flex-start; }
        .vend-attached .vend-stage {
          flex: 0 0 auto;
          width: calc(var(--vend-cab) + 40px);
          /* Reserve the console + seam on the right; a centred flex item with
             a right margin shifts left by half of it, which lands the pair's
             centre on the viewport centre. */
          margin-right: calc(var(--vend-cab) * ${(yo+Ne.w).toFixed(5)});
        }
        /* ── R15 · F4 · WHAT IS MOUNTED UNDER THE STAGE IS MOUNTED UNDER THE
           PAIR ────────────────────────────────────────────────────────────
           The margin-right above is what centres the PAIR: it shifts the
           cabinet COLUMN left by half the reserved console. Everything that
           sits in that column's normal flow inherited the shift — the status
           band with the ENTER CODE readout in it, and the SLOT CODE panel with
           the keypad — so both were centred on the cabinet while the object on
           screen is the pair: measured 121.82px off at 1440x900 and 142.43px at
           1920x1080, which is exactly --vend-cab x PAIR_MID_SHIFT and is the
           number autisk reported as 122/142.
           position:relative + left moves the PAINT and not the layout, so
           the stage box, the canvas width the slot-pick floor is measured
           against and the panel's own inner width are all untouched — this
           cannot cost the keypad a column or the cabinet a pixel. Both surfaces
           take the same declaration from the same const, so the band and the
           panel can never disagree about which object they belong to.
           The band stays inside the pair's painted span on every fold: its
           right edge lands at cab*1.2739 + 20 against a pair edge of
           cab*1.4671, i.e. clear for any cabinet above 104px. */
        .vend-attached .vend-rail,
        .vend-attached .vend-codepanel {
          left: calc(var(--vend-cab) * ${X1.toFixed(6)});
        }
        /* ── R8 · N2: THE REVEAL OVERLAYS BELONG TO THE PAIR ────────────────
           The FOURTH column-anchoring fault, and the last one: the settled
           receipt and the rip cutscene are absolute children of .vend-stage,
           they set right: 0, and they centre their content on that box —
           which is the cabinet COLUMN. The console is bolted to the column's
           right and paints at z 7, above the receipt (5) and the rip (6), so
           the right 32-51px of a 462px receipt — 16-23px of COLLECT, and the
           word "gold" off the summary — was hardware-over-hardware, hidden.
           Raising the receipt over the console was the other option and it was
           rejected: it silently inverts the r5 decision that keeps the console
           above the reveal cards, i.e. it fixes the receipt by breaking the
           cutscene (see REVEAL_*_Z). So the overlays stop AT the console
           instead. --vend-clear-r is the console's own left edge expressed
           as an inset from the stage's right edge — the same declaration the
           console positions itself with, read backwards, so the two cannot
           drift — plus REVEAL_CONSOLE_GAP_PX of seam. max(0px, …) keeps it
           inert on the folds where the column is already clear, and the base
           value is 0 so portrait and compact landscape (no attached console)
           are untouched. The rip reads its own clientWidth for the card grid,
           so the spread re-lays itself inside the clear column for free. */
        .vend-stage { --vend-clear-r: 0px; --vend-clear-l: 0px; }
        /* R10 · autisk nit: THE RECEIPT WAS CENTRED ON THE BOX, NOT ON THE
           MACHINE. --vend-clear-r already stops the overlay at the cabinet's
           painted RIGHT edge (the console's left, less the seam), but the
           overlay still started at the stage box's left edge — and the painted
           body starts ${(ke.left*100).toFixed(1)}% of the canvas
           further in. Half of that inset is exactly how far off centre the
           card sat: measured 24.3px at 1366x768, 26.8 at 1440x900, 28.8 at
           1920x1080. Giving the overlay the same inset on the LEFT makes its
           box the painted machine itself, so a centred card is centred on the
           machine, at every fold, with no measurement round-trip. */
        .vend-attached .vend-stage {
          --vend-clear-l: calc((100% - var(--vend-cab)) / 2 + var(--vend-cab) * ${ke.left.toFixed(6)});
          --vend-clear-r: max(
            0px,
            calc((100% + var(--vend-cab)) / 2 - var(--vend-cab) * ${Ja.toFixed(5)} + ${ow}px)
          );
        }
        /* One shadow under BOTH parts (the board's shared shadow). Same span
           arithmetic as the cabinet-only case, run over the PAIR's box: from
           the cabinet body's left edge to the console's right edge, with the
           same 11% bleed per side. The DEPTH does not change — the floor's
           painted perspective is fixed, so the pair's shadow is longer, never
           deeper (SHADOW_DEPTH is a fraction of the cabinet body width). */
        .vend-attached .vend-plateau {
          left: ${_r(ku.left)} !important;
          width: ${_r(ku.w)} !important;
        }
        /* The turntable arrows live OUTSIDE the pair: the left one keeps its
           inline gutter clamp on the cabinet side, the right one moves past
           the console. */
        .vend-attached .vend-arrow-next {
          right: auto !important;
          left: calc((100% - var(--vend-cab)) / 2 + var(--vend-cab) * ${(Ja+Ne.w).toFixed(5)} + ${fi}px) !important;
        }
        /* R10 · autisk nit: MIRRORED AROUND THE PAIR. The ▶ was placed against
           the console's right edge (a measured ${fi}px) while
           the ◀ still sat at the stage box's rest inset, which is a different
           distance from the CABINET's painted left edge at every fold: 12.6px
           at 1366x768, 19.9 at 1440x900, 26.0 at 1920x1080 against the ▶'s
           constant 8. The pair is the object, so both arrows are placed
           against the object's painted edges with the same gap.
           max() keeps the r4 viewport-edge clamp as a FLOOR: the mirrored
           position is always further from the screen edge than the rest inset
           (the attached console only exists from 354px of cabinet up, where
           the expression is >= -3.4px against a -8px rest), so the clamp only
           ever wins when it genuinely has to. */
        .vend-attached .vend-arrow-prev {
          left: max(
            var(--vend-arrow-inset),
            calc((100% - var(--vend-cab)) / 2 + var(--vend-cab) * ${ke.left.toFixed(6)} - ${fi+eo}px)
          ) !important;
        }
        /* R7 · finding 4: the CHASSIS SLAB behind the joint. See
           SEAM_SLAB_* for why a cast shadow was not enough. z-index 6 is above
           the turntable (auto) and below the console (7): it occludes the ghost
           machine and then the console's own ink edge and cast shadow draw the
           joint on top of it, so the pair reads as one chassis with a seam in
           it rather than two objects with a gap between them. */
        .vend-attached .vend-chassis-slab {
          position: absolute;
          z-index: 6;
          pointer-events: none;
          left: calc((100% - var(--vend-cab)) / 2 + var(--vend-cab) * ${Ne.bodyRight.toFixed(5)} - ${pu}px);
          width: calc(var(--vend-cab) * ${yo.toFixed(5)} + ${pu*2}px);
          top: calc(var(--vend-cab) * ${Ne.top.toFixed(5)} - ${fu}px);
          height: calc(var(--vend-cab) * ${Ne.h.toFixed(5)} + ${fu*2}px);
          background: ${G1};
        }
        .vend-console {
          position: absolute;
          z-index: 7;
          box-sizing: border-box;
          /* Geometry, all of it derived from the cabinet. THIS IS THE
             SKELETON: identical on all three machines, which is what the
             per-tier overlay diff proves (geometry delta 0). */
          left: calc((100% - var(--vend-cab)) / 2 + var(--vend-cab) * ${Ja.toFixed(5)});
          top: calc(var(--vend-cab) * ${Ne.top.toFixed(5)});
          width: calc(var(--vend-cab) * ${Ne.w.toFixed(5)});
          height: calc(var(--vend-cab) * ${Ne.h.toFixed(5)});
          padding: 11px 10px 10px;
          display: flex;
          flex-direction: column;
          gap: 6px;
          /* The guarantee, never the plan: the stack is budgeted to fit every
             desktop fold in the gate set. If a system font or a longer wrap
             ever pushes it, a control scrolls into reach instead of being
             unreachable, and the page itself still never scrolls. */
          overflow-y: auto;
          overflow-x: hidden;
          overscroll-behavior: contain;
          scrollbar-width: thin;
          /* MATERIAL: the same enamel plate as the cabinet it is bolted to. */
          border: 2px solid var(--sk-line);
          border-radius: 12px;
          background: linear-gradient(180deg, var(--sk-hi) 0%, var(--sk-face) 46%, var(--sk-lo) 100%);
          color: var(--sk-ink);
          box-shadow:
            inset 0 2px 0 ${od},
            inset 0 -3px 4px var(--sk-shade),
            inset 2px 0 3px rgba(255,255,255,0.35),
            /* R6 · round-5 flag (k): the console CASTS into the joint.
               Measured, the right turntable ghost is 96.2% covered at every
               desktop fold (1280 59.7% console + 36.5% cabinet, 1366 64.1 +
               32.1, 1440 48.9 + 47.3, 1920 40.3 + 55.9) — what is left is the
               ~12px seam between the cabinet's flank and the console, and the
               ghost's lit edge showed in it as a bright strip with a hard
               vertical cut, which is what reads as an occlusion ACCIDENT. A
               left-hand cast shadow puts that strip in the console's own
               shadow, so the seam reads as the third machine standing BEHIND
               the pair. It is the only lever available: the console width is
               approved as-is and the turntable geometry is a Tim call, and no
               z-order or opacity change can uncover a machine that a nearer,
               opaque object is standing in front of. */
            -12px 0 16px -6px rgba(3,5,8,0.72),
            0 6px 16px rgba(0,0,0,0.45);
        }
        /* The joint: a dark shadow line down the flank the cabinet stands
           against, so the seam reads as two parts bolted together. */
        .vend-console::before {
          content: '';
          position: absolute;
          left: -2px; top: 6px; bottom: 6px;
          width: 3px;
          border-radius: 2px;
          background: rgba(0,0,0,0.55);
          pointer-events: none;
        }
        /* The console's half of the uniform reveal dim: radius matched to the
           plate, above the console's own children (they are z:auto inside its
           stacking context) and pointer-transparent, so every control under it
           stays live — the property the r5 z-index was protecting in the first
           place.
           inset 0, NOT -2px. The console is an overflow-y:auto box budgeted to
           the pixel, and a pseudo-element hanging 2px past its padding box adds
           2px of scrollHeight — i.e. a scrollbar on the plate at EVERY desktop
           fold, which is what it did (1920x1080 read 2px over against a HEAD
           that read 0). The 2px it gave up is the ink border, which overflow
           clipped away unpainted anyway. */
        .vend-console::after {
          content: '';
          position: absolute;
          inset: 0;
          border-radius: 12px;
          z-index: 3;
          pointer-events: none;
          background: rgba(${ld}, var(--vend-reveal-dim, 0));
        }
        .vend-console > .vend-screw { position: absolute; }
        .vend-console > .vend-screw.is-tl { top: 6px; left: 6px; }
        .vend-console > .vend-screw.is-tr { top: 6px; right: 6px; }
        .vend-console > .vend-screw.is-bl { bottom: 6px; left: 6px; }
        .vend-console > .vend-screw.is-br { bottom: 6px; right: 6px; }
        /* The AUTOMAT nameplate: a stamped plate on the plate (the board's top
           element), ink legend, its own bevel. */
        .vend-console-plate {
          flex: 0 0 auto;
          text-align: center;
          padding: 3px 6px 4px;
          border: 1.5px solid var(--sk-line);
          border-radius: 8px;
          background: linear-gradient(180deg, var(--sk-face) 0%, var(--sk-lo) 100%);
          box-shadow: inset 0 1px 0 rgba(255,255,255,0.6), inset 0 -2px 3px var(--sk-shade);
        }
        .vend-console-brand {
          display: block;
          font-family: "Geist Mono", ui-monospace, monospace;
          /* R7 · nit (b): 9.5px is below the 11px floor the rest of the
             desktop chrome holds. The tracking pays for the extra pixel of
             width (0.2em -> 0.14em) so the plate does not have to. */
          font-size: 11px;
          letter-spacing: 0.14em;
          line-height: 12px;
          color: var(--sk-ink-soft);
        }
        .vend-console-mark {
          display: block;
          font-family: "Geist", system-ui, sans-serif;
          font-weight: 800;
          font-size: clamp(14px, calc(var(--vend-cab) * 0.048), 21px);
          letter-spacing: 0.14em;
          line-height: 1.15;
          color: var(--sk-ink);
        }
        .vend-console-bal { flex: 0 0 auto; display: flex; flex-direction: column; gap: 2px; }
        .vend-console-ballabel {
          font-family: "Geist Mono", ui-monospace, monospace;
          font-size: 12px;
          font-weight: 700;
          letter-spacing: 0.12em;
          line-height: 13px;
          color: var(--sk-ink);
        }
        .vend-console-balrow {
          display: flex;
          align-items: center;
          gap: 5px;
          font-family: "Geist Mono", ui-monospace, monospace;
          font-size: 12px;
          font-weight: 600;
          letter-spacing: 0.06em;
          color: var(--sk-ink);
        }
        .vend-console-balrow .vend-ledwell { flex: 1 1 auto; min-width: 0; justify-content: flex-start; }
        /* R15 · N2. The console's BALANCE well is the one that is WIDER than
           its digits, so with the slot in flow it would float in the middle of
           the readout instead of being seated in the plate's edge, which is
           where the board draws it. space-between puts the digits at the left
           and the hardware at the right — and when a long balance closes that
           gap, the slot's own margin is what is left, so the 8px of air is a
           floor rather than a coincidence. */
        .vend-console-balrow .vend-ledwell.has-coin { justify-content: space-between; }
        /* The three machine keys with the board's lamps ABOVE them, not inside:
           on a console this narrow a 7px dot plus a word does not fit one 52px
           cap, and the board draws the lamp on the plate anyway. Lit on the
           armed machine, dark-seated glass on the other two (selection STATE,
           never a value). */
        .vend-console-keys { flex: 0 0 auto; display: flex; gap: 5px; }
        .vend-console-key { flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 3px; }
        .vend-console-key > button { width: 100%; font-size: ${Tu}px !important; padding: 0 3px !important; letter-spacing: 0.02em !important; }
        .vend-console-lamp { width: 7px; height: 7px; border-radius: 4px; flex: 0 0 auto; }
        .vend-console-block { flex: 0 0 auto; display: flex; flex-direction: column; gap: 3px; }
        .vend-console-label {
          font-family: "Geist Mono", ui-monospace, monospace;
          font-size: 12px;
          font-weight: 700;
          letter-spacing: 0.1em;
          line-height: 14px;
          color: var(--sk-ink);
          text-wrap: pretty;
          text-wrap: balance;
        }
        .vend-console-block .vend-stepper-row { gap: 6px !important; }
        /* The value box between the two keys. The base .vend-select paints a
           21px "affordance tab" behind the chevron (R3) and reserves 28px of
           right padding for it; at the console's 64-107px box that tab is a
           third of the control and the value ran under it. The console keeps
           the CHEVRON (the thing that says "this opens a list") and drops the
           tab, so the digits get the width back. */
        /* ── R8 · N1: THE WELL IS SIZED AGAINST THE FOLD IT IS PAINTED AT ──
           R7 raised the right padding to 18px because a 800px-tall desk showed
           6.33px of clearance. It measured the wrong axis. --vend-cab is a dvh
           expression, so the console — and this box with it — scales with
           viewport HEIGHT: at 1366x768 the same control is 64px wide, not 76,
           its content box is 38px, and "10.00" paints 42.91px. The extra 2px
           of padding made the slice 4.67px deep instead of 2.67px.
           Three measured moves, together worth 12.9px at the tightest fold:
             · letter-spacing 0 inside the well (-3.90px). It is the one place
               on the machine where tracking buys nothing: five monospace
               digits are already a grid, and the label above carries the unit.
             · the chevron moves 3px closer to its own edge and the right
               padding follows it down to 12px (+6px of content box). The
               affordance is not smaller and not fainter — only nearer the rim.
             · left padding 6 -> 4 (+2px). The value is centred, so this is
               width, not a shift the eye can read.
           and below ~790px of viewport height the digits step to 12px
           (-3.00px), which is where the box crosses under 62px. Measured at
           1366 and 1280 over heights 760-800 in 4px steps, plus 1440x768:
           worst clearance 4.98px (was -7.91px), and the glyph clears the
           chevron by >= 4.19px everywhere. Every target on the row is still
           44px: none of this comes out of a key. */
        /* ── R16 · item 10 · THE CARET IS AN LED, NOT INK ─────────────────
           The compact chevron was drawn in var(--sk-ink), i.e. in the SKIN's
           ink — which is correct on cream enamel and wrong here, because the
           box it is drawn on is the constant dark LED well. On OBSIDIAN the
           ink is cream and the mark is obvious; on TIDE it is #1A1D21 on
           #0E1116 (1.06:1) and on STORM #14181F on #0E1116 (1.03:1), i.e. the
           affordance that says "this opens a list" was invisible on two of the
           three machines — Tim's law 1 inverted, again.
           It goes to the well's own amber (10.81:1 on this face, the same
           token the digits beside it already use) and is therefore CONSTANT
           across skins, exactly like the digits and the well: the caret is
           part of the readout's material, not part of the plate's. */
        /* R18 · every stepper-value rule below is stated for BOTH element
           types. The price box is an <input> now and the packs box is still a
           <select>, and they are the same atom in the same slot: if one of
           these rules ever applied to only one of them the two rows would stop
           being the same width, which is precisely the geometry r16 sized the
           totals against. The CARET declarations stay select-only — a text box
           that paints "this opens a list" is a lie — so each rule is split into
           a SIZING half (both) and a MARK half (select). */
        .vend-console-block .vend-stepper-row > select,
        .vend-console-block .vend-stepper-row > input {
          min-width: 0 !important;
          font-size: 13px !important;
          letter-spacing: 0 !important;
          padding: 0 12px 0 4px !important;
        }
        .vend-console-block .vend-stepper-row > select {
          background-image:
            linear-gradient(45deg, transparent 50%, ${b.amber} 50%),
            linear-gradient(135deg, ${b.amber} 50%, transparent 50%),
            linear-gradient(180deg, #090b0e 0%, ${b.well} 100%) !important;
          background-position: right 6px center, right 1px center, center !important;
          background-size: 5px 5px, 5px 5px, 100% 100% !important;
        }
        /* Declared straight after the base rule so it wins on SOURCE ORDER at
           equal specificity — the media-query trap this file logged in r5. */
        @media (orientation: landscape) and (max-height: ${Q1}px) {
          .vend-console-block .vend-stepper-row > select,
          .vend-console-block .vend-stepper-row > input { font-size: 12px !important; }
        }
        /* THE NARROW-CONSOLE READOUT (measured, not a breakpoint guess).
           A stepper row is 44 + value + 44 with 12px of gaps, so on the
           tightest laptop fold in the gate set (1366x768: console 184px,
           inner 164px) the value box is 64px. "20 PACKS - MAX", the desktop
           long form, needs 109px there and would be clipped mid-word.
           Stacking the value onto its own row was built and MEASURED FIRST and
           is why this comment exists: it made the select 30px tall, i.e. under
           the 44px touch floor, and cost 100px of console height. So the VALUE
           gets shorter instead of the control getting smaller, exactly as
           portrait already does at 86px: the count alone, with the unit and
           the ceiling read from the label directly above it. Nothing moves,
           nothing shrinks, every target stays 44px. */
        .vend-console-totals { flex: 0 0 auto; display: flex; gap: ${mw}px; }
        .vend-console-tot { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
        /* R16 · item 3. Each column's flex-basis is the width its OWN worst
           case needs; the shared leftover is split evenly, so on a roomy
           console both wells still grow. Shrink is left at 1 rather than 0
           because a console narrower than the two bases (reachable only under
           the 600px fold, below every viewport in the gate set) must give the
           digits a smaller box, not push the plate open. */
        .vend-console-totals > .vend-console-tot:first-child {
          flex: 1 1 ${or(tl,nl)}px;
        }
        .vend-console-totals > .vend-console-tot:last-child {
          flex: 1 1 ${or(qo,nl)}px;
        }
        .vend-console-tot .vend-ledwell { letter-spacing: 0; }
        .vend-console-tot > span:first-child {
          font-family: "Geist Mono", ui-monospace, monospace;
          font-size: 12px;
          font-weight: 700;
          letter-spacing: 0.06em;
          line-height: 13px;
          color: var(--sk-ink);
        }
        .vend-console-tot .vend-ledwell { justify-content: flex-start; }
        /* The primary key scales its legend with the cabinet so
           "VEND 20 PACKS - 20.00" cannot outgrow the plate on the tightest
           laptop fold. The KEY itself does not shrink: it stays the tallest,
           widest, only ringed control on the console. */
        .vend-console .vend-cta {
          flex: 0 0 auto;
          font-size: clamp(11px, calc(var(--vend-cab) * 0.0305), 16px) !important;
          /* R14 · B2, the FULL tier's own share of the same defect. The clamp
             floors the legend at 11px, so on the two folds where it bottoms
             out (1366x768, 1280x800 — cab 354.4, 0.0305 x that = 10.8) and on
             1440x900 at twenty packs, "VEND 20 PACKS · 20.00" ran 2px past the
             key's client width inside an overflow:hidden box. r13's CTA gate
             only ever measured the COMPACT tier, so a 2px clip on desktop went
             unreported for two rounds. 0.03em and a 2px flex gap give back
             4-5px at every fold on the clamp's floor: measured, not budgeted. */
          letter-spacing: 0.03em !important;
          gap: 2px !important;
          padding: 14px 4px !important;
          white-space: nowrap;
          overflow: hidden;
        }
        /* ONE LINE, and this needs the belt AND the braces. The CTA sets
           white-space:nowrap, which is shorthand for text-wrap-mode:nowrap,
           and the label span carries .vend-balance, whose text-wrap:balance
           RESETS text-wrap-mode back to wrap. So the inherited nowrap was
           being cancelled by a rule that looks like it only touches line
           balancing, and the key rendered VEND 3 / PACKS with the separator
           dangling on the first line. Caught on the render, not in review. */
        .vend-console .vend-cta > span { white-space: nowrap; text-wrap: nowrap; }
        .vend-console .vend-cta .vend-ledwell { padding: 2px 5px; }
        .vend-console-row { flex: 0 0 auto; display: flex; gap: 6px; align-items: stretch; }
        .vend-console-row > *:first-child { flex: 1 1 auto; min-width: 0; }
        .vend-console-row .vend-hwkey { font-size: 11px !important; padding: 0 6px !important; }
        .vend-console-row > .vend-hwkey:last-child { flex: 0 0 44px; font-size: ${Nr}px !important; }
        /* LAST VENDS, and the honest arithmetic behind it. The console's
           height IS the cabinet body's height, and the ten fixed elements
           above it measure 595px inside the 595px plate a 1440x900 laptop
           gives them. So on 900px and below there is no room for a history
           row, and letting the block merely SHRINK produced the worst of both:
           a chip sawn in half at the bottom of the plate (seen on the settled
           render, not in review). It is therefore shown only where a full row
           actually fits, and hidden everywhere else rather than clipped.
           TIM-CALL: the board has no history block either, so the question is
           whether LAST VENDS keeps this slack-driven home, moves into the
           receipt, or is dropped from desktop the way it already is from
           portrait. Nothing about the receipt or the verify path moves either
           way; this is presentation only. */
        .vend-console-history {
          display: none;
          flex: 1 1 auto;
          min-height: 0;
          flex-wrap: wrap;
          align-content: flex-start;
          gap: 5px;
          overflow-y: auto;
          overscroll-behavior: contain;
        }
        /* Declared AFTER the block above on purpose: a media query adds no
           specificity, so the unconditional display declaration has to lose on source
           order (the trap this file has been bitten by before). */
        @media ${Zr("(min-height: 1000px)")} {
          .vend-console-history { display: flex; }
        }
        .vend-console-legal {
          flex: 0 0 auto;
          display: flex;
          flex-direction: column;
          align-items: center;
          font-family: "Geist Mono", ui-monospace, monospace;
          /* R7 · nit (b): the compliance line is the one string a player is
             most likely to be told to read, and it was the smallest type on
             the machine. 11px floor, tracking flattened to hold the wrap. */
          font-size: 11px;
          letter-spacing: 0;
          /* 12px leading, not 13: the console's stack is budgeted to the pixel
             and the extra pixel of type had to be paid for out of the extra
             pixel of leading, or the plate grew a scrollbar at EVERY desktop
             fold (measured: 2px over on 1920x1080 with 13px). */
          line-height: 12px;
          text-align: center;
          color: var(--sk-ink-soft);
          text-wrap: pretty;
          text-wrap: balance;
        }
        .vend-console .vend-machine-caption {
          flex: 0 0 auto;
          font-family: "Geist Mono", ui-monospace, monospace;
          font-size: 12px;
          line-height: 14px;
          text-align: center;
          color: var(--sk-ink-soft);
          margin-top: 0 !important;
        }
        .vend-console .vend-disclosure-slot-desk { flex: 0 0 auto; margin-top: -2px; }
        .vend-shell { display: grid; grid-template-columns: minmax(0, 560px) 320px; gap: 24px; align-items: start; position: relative; }
        /* ── PORTRAIT phones: ONE SCREEN, no page scroll (SPEC-PORTRAIT-0831).
           Four bands top→bottom: slim top strip (identity · BALANCE · display
           toggle · help) / the STAGE as the hero / a floating control zone with
           no card chrome / a slim money strip pinned to the bottom edge.
           The old stack scrolled 1.54-1.67 screens (docH 1407 vs 915/844).

           Method: COMPACT THE REAL LAYOUT, never transform:scale it (learning
           13) — every control keeps its true >=44px runtime box. The stage
           absorbs whatever height is left over and the machine derives its
           WIDTH from that height through its 520/760 aspect ratio, so the
           machine can never push a control off the screen. The same expression
           caps .vend-stage so the turntable arrows keep hugging the cabinet.
           --vend-chrome is the measured height of the three non-stage bands
           plus the rail and paddings — half of it a constant, half the money
           strip's live measured height (verified at 412x915, 390x844 and the
           STRESSED short viewports 360x740 / 412x738, where browser chrome
           eats the dvh); the flex cap is the real guard, this only keeps the
           arrows tight.

           Width-only media would also catch landscape phones and hand them the
           stack — where the first paint is machine-glass only (mobile-QA
           CRITICAL) — hence the orientation clause. */
        /* R16 - item 2, the portrait half. 246px of rail at 360x740 against a
           287px minimum sentence: there is no size at or above the 11px floor
           that fits it, so the tail leaves and the hash keeps the whole width,
           which is the same call the compact console made in r14 and for the
           same arithmetic. The claim is unchanged in textContent and the
           receipt states it again in full. */
        @media (max-width: 940px) and (orientation: portrait) {
          .vend-seedline > .vend-seedtail { display: none; }
        }
        @media (max-width: 940px) and (orientation: portrait) {
          .vend-root {
            /* The non-stage bands: 300px of top strip + rail + control zone +
               paddings + gaps, PLUS the money strip's own MEASURED height
               (--vend-strip, set from a ResizeObserver on the strip; the 40px
               fallback covers the frame before the first measurement). The
               strip used to be counted as a hard-coded 36px reserve, which
               under-counted it on a 360px-wide phone — its compliance line
               wrapped to two lines there and the band painted over the stepper
               row (blind mobile QA, 2026-08-31). Counting the real number in
               BOTH places (reserve and budget) means the stage — the only
               elastic band — shrinks instead. */
            /* SPEC-INKHW C re-budget. The EASY/MEDIUM/HARD row (44px key + 5px
               gap = 49) left band 3; the VEND key took 8 of it back (15->19px
               of vertical padding) and the two steppers took 8 more (44->52px
               keys), so the constant drops by 33: 300 -> 267. MEASURED, not
               estimated: _ihw-band.mjs reports the real band rects at
               360x740 / 393x852 / 412x915 and they all clear the strip. */
            /* ── R3 · BLOCKER B3: the RAIL's real height is now in the budget.
               The constant counted the rail at its READY height (50px: the
               ENTER CODE bar). During a vend the rail hosts pack chips AND the
               two-line VENDING x/y + SEED COMMITTED block and measures 95px —
               45px it had never been given. The stage's own children cannot
               shrink, so those 45px came out the bottom and the rail painted
               across the SKIP button: 374.9x25px of overlap at 393x852 and
               298.3x25 at 360x740 (autisk, blind, 2026-09-02) — line 2 of the
               vend status was unreadable at exactly the moment it matters.

               267 -> 317 = +45 for the rail, +4 for the ink line and skirt
               band 1 gained when the top strip became a cream card (M3), (which is now RESERVED at its
               2-line height in every phase, below, so nothing reflows when a
               vend starts) plus 1px of rounding breath. The cabinet pays for
               it, which is the only band that can: measured after, the glass
               hit-cells are 44.9px at 393x852, still over the 44px touch floor
               (the binding constraint on this screen), and the canvas stays
               above SLOT_PICK_MIN_CANVAS_PX so slot-pick is still offered. */
            --vend-chrome: calc(317px + var(--vend-strip, 40px));
            /* border-box or the paddings ADD to 100dvh and the page scrolls by
               exactly padding-top + padding-bottom. */
            box-sizing: border-box;
            height: 100dvh !important;
            min-height: 100dvh !important;
            /* R6: same two-declaration fallback as the base rule above. */
            overflow: hidden !important;
            overflow: clip !important;
            /* +6px: a visible breath between the last control and the strip's
               first line, so they never read as one block. */
            padding: 6px 6px calc(var(--vend-strip, 40px) + 6px) !important;
          }
          .vend-shell {
            display: flex !important;
            flex-direction: column !important;
            width: 100% !important;
            max-width: none !important;
            height: 100% !important;
            min-height: 0;
            gap: 6px;
            /* The desktop grid sets align-items:start; in this column flex that
               would shrink every band to its own content width. */
            align-items: stretch !important;
          }
          /* Band 1 — top strip. */
          .vend-topstrip { flex: 0 0 auto; }
          /* Band 2 — the stage (hero). */
          .vend-stage {
            flex: 0 1 auto;
            min-height: 0;
            min-width: 0;
            width: 100%;
            /* The cabinet is as big as the leftover height allows, and never
               wider than the column. Capping the STAGE (not just the machine)
               keeps the absolutely-placed turntable arrows hugging the
               cabinet edges instead of drifting to the screen edges. */
            max-width: min(100%, calc((100dvh - var(--vend-chrome)) * 0.6842));
            align-self: center;
            display: flex;
            flex-direction: column;
          }
          .vend-stage .vend-turntable,
          .vend-stage .vend-plateau-track {
            flex: 0 0 auto;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 auto !important;
          }
          /* R3 · B3: a FIXED box, not a min-height. 95px is the rail's own
             measured two-line vend height (chip row 34 + 6 + status 45 + 12 of
             padding), reserved in READY too so the cabinet never resizes when
             a vend starts — the same no-reflow doctrine the rest of this band
             already follows. overflow-y:auto is the hard guard: with 20
             packs queued the chips would otherwise wrap past even this height
             and walk back into the CTA, which the old min-height had no answer
             for at all. */
          .vend-rail {
            box-sizing: border-box;
            flex: 0 0 95px !important;
            height: 95px !important;
            min-height: 0 !important;
            /* R14 · B1: hidden, not auto. The chips are a nowrap conveyor now,
               so the band's content height is a constant (one chip row + one
               status block) instead of a function of packCount, and the guard
               a 20-pack round used to need is gone with the thing it guarded
               against. A fixed box with overflow:auto is a scrollbar waiting
               for content; this one is a status band. */
            overflow: hidden;
            overscroll-behavior: contain;
            /* wrap + a fixed height would otherwise spread the two lines to
               the box's top and bottom edges; they are one status, so they
               group. */
            align-content: center;
            margin-top: 2px !important;
            padding: 4px 8px !important;
            gap: 6px !important;
          }
          /* R6 · finding 3: an EMPTY ready-phase rail reserves nothing. See
             railCollapsed (in the TSX) for why this cannot move the cabinet or the CTA. */
          .vend-rail.is-collapsed {
            flex: 0 0 0px !important;
            height: 0 !important;
            margin-top: 0 !important;
            padding: 0 !important;
            border-width: 0 !important;
          }
          /* Band 3 — floating control zone: no cards, no plank. margin-top
             auto anchors it just above the money strip, so any slack left by
             a conservative --vend-chrome opens as breathing room under the
             cabinet instead of pushing a control off the screen. */
          .vend-controls-portrait { flex: 0 0 auto; gap: 4px !important; margin-top: auto; min-width: 0; }
          .vend-portrait-row { display: flex; gap: 6px; align-items: stretch; min-width: 0; }
          /* min-width:0 all the way down: a native select's min-content width
             is its LONGEST option ("20 PACKS · MAX"), which otherwise pushes
             the whole column past the viewport width. */
          .vend-portrait-row .vend-stepper-row { min-width: 0; }
          .vend-portrait-row .vend-stepper-row > select,
          .vend-portrait-row .vend-stepper-row > input {
            min-width: 0 !important;
            width: 0 !important; /* intrinsic contribution 0; flex-grow fills it */
            font-size: 13px !important;
            /* ── R6 · autisk r4 finding 2: the value ran under the tab ──────
               The base .vend-select paints a 21px cream AFFORDANCE TAB at
               "right 2px", so the tab's left edge is 23px in from the padding
               box. Portrait reserved 20px (10px on the narrow query below), so
               the content box ran 3-13px INTO the tab, and at 360x740 "1.00"
               cleared the tab by 2.32px — the last glyph sitting on its edge.
               Raising padding-right alone CANNOT fix it: the value is
               left-aligned, so its right edge is padL + textWidth and does not
               move when the right padding grows. What has to shrink is the
               AFFORDANCE, and the console solved this exact problem already —
               it keeps the chevron and drops the cream tab. Portrait now uses
               the console's compact mark, which is the same idiom the player
               sees on the desktop machine.
               Affordance zone after this: 5px mark at "right 4px" = 9px, plus
               the 5px lead-in the console uses = 14px. padding-right is 18px,
               comfortably >= it, at every portrait width.
               Measured clearance (value right edge -> mark left edge):
                 360  1.00  12.32px · 10.00  4.40px · 20  36.08px
                 393  1.00  18.18px · 10.00  9.60px
                 412  1.00  27.68px · 10.00  19.10px                        */
            padding: 0 18px 0 6px !important;
          }
          /* R16 · item 10, the portrait half of the same mark. Select only. */
          .vend-portrait-row .vend-stepper-row > select {
            background-image:
              linear-gradient(45deg, transparent 50%, ${b.amber} 50%),
              linear-gradient(135deg, ${b.amber} 50%, transparent 50%),
              linear-gradient(180deg, #090b0e 0%, ${b.well} 100%) !important;
            background-position: right 9px center, right 4px center, center !important;
            background-size: 5px 5px, 5px 5px, 100% 100% !important;
          }
          /* Both clusters share the leftover evenly: with the portrait option
             labels compacted, "10.00" is the widest value either shows. */
          .vend-portrait-row > .vend-stepper-cluster { flex: 1 1 0; }
          /* The space the tier row gave back (SPEC-INKHW C): the primary key
             and the stepper keys are the two biggest targets on the screen.
             R3 gives 5px of that headroom per side BACK, to buy the stepper
             groups the cream cards brand QA asked for (M4) without taking a
             pixel off the cabinet — the cabinet is already at the width its
             glass hit-cells need to clear the 44px touch floor. VEND still
             stands at ~57px, well over the floor and still the tallest thing
             on the console. */
          .vend-cta { padding-top: 14px !important; padding-bottom: 14px !important; }
          /* ── R3 · BRAND M4: the two stepper groups sit in cream cards ─────
             They were the last loose controls on the portrait console —
             floating keys on the room while everything around them had become
             enamel hardware. Same material as <Card> and the top strip (ink
             line, bevel, two corner screws drawn as a background layer so the
             groups need no extra DOM), deliberately shallow so the band grows
             by 9px and not by a card's worth of padding.

             The GUTTER is the point of the finding: card-to-card and
             card-to-screen-edge are now the same 6px, because the row gap and
             the root's side padding are the same declaration-for-declaration
             value. */
          .vend-portrait-row { gap: 6px; }
          .vend-portrait-row > .vend-stepper-cluster {
            box-sizing: border-box;
            padding: 3px 6px 4px;
            border: 1.5px solid var(--sk-line);
            border-radius: 11px;
            background:
              radial-gradient(circle at 6px 6px, var(--sk-deep) 0 2px, rgba(0,0,0,0) 2.4px),
              radial-gradient(circle at calc(100% - 6px) 6px, var(--sk-deep) 0 2px, rgba(0,0,0,0) 2.4px),
              linear-gradient(180deg, var(--sk-hi) 0%, var(--sk-face) 55%, var(--sk-lo) 100%);
            box-shadow:
              inset 0 2px 0 rgba(255,255,255,0.75),
              inset 0 -2px 3px var(--sk-shade),
              0 3px 8px rgba(0,0,0,0.42);
          }
          /* ── R4 · autisk nit: BOTH screws, and the label starts after one ──
             The two stepper cards drew two corner screws and only the RIGHT
             one was ever visible. The cause was not the screw and not the
             padding: the label is its own little OPAQUE cream nameplate (it
             floats on the room, so it was given a plaque of its own), and at
             360w that plaque measured 160.9px inside 160px of content box —
             it started at the padding edge and painted straight over the
             screw at padding-box x 3.6-8.4.
             So the plaque is moved off the fastener and PAYS FOR ITSELF: 7px
             of left margin clears the screw by 2.6px, and it is bought back
             (and then some) from the label's own tracking and plaque padding,
             which at 17 characters is worth ~14px. Measured after at 360w:
             plaque 153.6 inside 160, both screws painted, no ellipsis. */
          .vend-portrait-row > .vend-stepper-cluster > .vend-stepper-label {
            color: var(--sk-ink);
            margin-left: 7px;
            letter-spacing: 0.06em;
            padding: 0 5px;
          }
          .vend-portrait-row .vend-stepper-row > button,
          .vend-portrait-row .vend-stepper-row > select,
          .vend-portrait-row .vend-stepper-row > input { min-height: 52px !important; }
          /* The code bar has to fit the rail box the old glass hint used: a
             taller rail shrinks the cabinet, and the cabinet's WIDTH is what
             keeps the glass hit-cells above the 44px touch floor at 390x844
             (measured 45.4px, 1.4px of headroom). So CLEAR stays a compact
             30px key here — the tap target the shipped hint already had, and
             the reason the keypad is desktop-only. Everything else in this
             layer is >=12px (F7). */
          /* .vend-rail scope, not a bare .vend-codebar: the base rule is
             declared LATER in this sheet and a media query adds no
             specificity, so an equal-specificity override here would lose. */
          .vend-rail .vend-codebar { gap: 6px; }
          .vend-codebar .vend-led { font-size: 13px; letter-spacing: 0.1em; padding: 4px 8px; }
          /* HIT-EXTENDER (mobile-QA: the key measured 61.4x30, under the 44px
             touch floor). The REAL, hit-testable button box is now 44px tall,
             while the painted key face stays EXACTLY 61.4x30 and the rail keeps
             its height to the pixel:
               · min-height 48px grows the border box (48, not 44: the gate taps
                 8px clear of the visible face on BOTH sides, which needs 30+16;
                 48 still lands inside the rail's own 50px border box, y 563-611
                 vs 562-612, so nothing outside the rail is reachable);
               · margin -9px 0 gives that growth straight back to the flex line,
                 so the codebar's line height — and therefore the rail, and
                 therefore --vend-chrome and the glass cells' 1.4px of headroom
                 — do not move at all;
               · the plaque face moves to a ::before inset by that same 9px, so
                 not one rendered pixel of the key changes.
             Padding-plus-negative-margin ALONE was rejected: padding grows the
             box that carries the background and border, i.e. the VISIBLE key.
             An ::after hit layer was rejected too — a pseudo-element is not a
             separate hit target, it only widens its originating element's hit
             region, so the button's own geometry would still report 30px to
             every measuring gate. Here the 44px is real element geometry. */
          .vend-codebar .vend-key-clear {
            min-height: 48px;
            min-width: 0;
            /* NB (fb-d item 10, investigated and dismissed): a scrollWidth-vs-
               clientWidth sweep reports a 2px overflow on this key (60 vs 58)
               and it reads like a letter overhang. It is not. Neutralising the
               ::before face below (left/right 0 instead of -1.5px) drops
               scrollWidth to exactly 58 — the 2px IS the decorative face, which
               overhangs the padding box on purpose so it lands on the old
               61.4x30 rectangle. The text measures 38.41px in a 38.41px content
               box. Do not "fix" this by adding padding: padding grows
               scrollWidth and clientWidth together and moves the pair to 64/62
               with the same +2, while making the key wider for nothing. */
            padding: 0 10px;
            margin: -9px 0;
            /* Own stacking context so the z-index:-1 face cannot fall behind
               the rail's backplate. */
            position: relative;
            z-index: 0;
            background: none;
            border-color: transparent;
            box-shadow: none;
          }
          /* Offsets are relative to the button's PADDING box, so the 1.5px
             borders are backed out: the face's border box lands exactly on the
             old 61.4x30 rectangle, centred in the 44px target. */
          .vend-codebar .vend-key-clear::before {
            content: '';
            position: absolute;
            z-index: -1;
            left: -1.5px;
            right: -1.5px;
            top: 7.5px;
            bottom: 7.5px;
            border: 1.5px solid var(--sk-line);
            border-radius: 9px;
            background: linear-gradient(180deg, var(--tier-key-top, var(--sk-hi)) 0%, var(--tier-key-bottom, var(--sk-lo)) 100%);
            box-shadow:
              inset 0 2px 0 rgba(255,255,255,0.9),
              inset 0 -2px 2px var(--sk-shade),
              0 2px 0 var(--sk-deep);
          }
          /* The hit-extender button carries no visible face, so its pressed
             state has to be written onto the ::before cap or CLEAR would be
             the one key on the machine that does not depress. */
          .vend-codebar .vend-key-clear:active:not(:disabled)::before {
            box-shadow: inset 0 3px 5px var(--sk-shade), inset 0 -1px 0 rgba(255,255,255,0.5);
          }
        }
        /* Portrait-only band components. These classes are rendered ONLY inside
           the portrait tree, so they need no media guard and no !important. */
        /* The strip floats on the ROOM, and TIDE's room is a lit cream wall:
           measured 1.42:1 for the BALANCE label and 2.50:1 for its value on a
           390x844 screen (F7 re-measure). It now carries the same gradient
           band the money strip uses at the other edge — transparent at its
           inner edge so it still sits ON the scene rather than becoming a
           plank — and bleeds through the root's 6px padding to the screen
           edges. Measured after: >=6:1 on all three rooms. */
        /* ── R3 · BRAND M3 + jesse NO 2: band 1 is a CREAM CARD ────────────
           Two findings, one rule. Brand QA: the portrait top strip was the one
           surface in the console still floating as loose text on a dark wash —
           "leest als losse tekst op de kamer" — while every other panel had
           become cream enamel hardware. autisk M3: portrait cards had no
           screws. So the strip now carries the SAME material as <Card>: the
           enamel gradient, the 2px ink line, the inset bevel and the two
           corner screws (drawn here as a background layer, so the strip needs
           no extra DOM and no extra height).

           And the layout becomes a GRID, because the badge below has to sit
           under the wordmark without costing the band a pixel: identity
           stacks in column 1, the money and the two keys hold their own
           columns and span both rows. */
        .vend-topstrip {
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto auto auto;
          grid-template-rows: auto auto;
          align-items: center;
          column-gap: 8px;
          row-gap: 0;
          min-height: 44px;
          margin: -6px -6px 0;
          /* No vertical padding beyond the SAFE AREA: the 44px keys ARE the
             band's height, and the badge row is bought back out of the
             identity column's own leading (wordmark 19 + badge 12 = 31, under
             the key's 44), so band 1 grows by only the 2px ink line + 2px of
             skirt — plus the notch inset.
             R16 · item 9: the strip's own top sits at y=0 by design (it hangs
             off the viewport edge), and the wordmark's glyph box measured
             1.5px ABOVE it — text touching the physical edge of the screen on
             all three portrait folds. A rule written against env() alone would
             have measured 0 in every browser the gates run in and shipped the
             same defect with a comment attached, so the inset has a real
             floor and grows to the notch where there is one. */
          padding: max(${dw}px, env(safe-area-inset-top, 0px)) 12px 2px;
          box-sizing: border-box;
          border: 2px solid var(--sk-line);
          border-top: none;
          border-radius: 0 0 12px 12px;
          background:
            radial-gradient(circle at 7px 7px, var(--sk-deep) 0 2.2px, rgba(0,0,0,0) 2.6px),
            radial-gradient(circle at calc(100% - 7px) 7px, var(--sk-deep) 0 2.2px, rgba(0,0,0,0) 2.6px),
            linear-gradient(180deg, var(--sk-hi) 0%, var(--sk-face) 55%, var(--sk-lo) 100%);
          box-shadow:
            inset 0 -2px 0 rgba(255,255,255,0.55),
            inset 0 2px 3px var(--sk-shade),
            0 3px 10px rgba(0,0,0,0.45);
          position: relative;
          z-index: 3;
        }
        .vend-topstrip-mark {
          grid-column: 1;
          grid-row: 1;
          font-weight: 800;
          font-size: 15px;
          /* 0.07em, not the 0.14em this carried as a flex child: column 1 of
             the strip grid is 83px at 393w and the wordmark measured 89, so it
             ellipsised to "AUTOM...". Tracking gives the 6px back without
             touching the size. (Declared HERE, not in the portrait query: the
             base rules are later in this sheet and a media query adds no
             specificity — the trap this file has been bitten by before.) */
          letter-spacing: 0.07em;
          /* Ink on cream now: 13.20:1 (it was near-white on a dark wash). */
          color: var(--sk-ink);
          min-width: 0;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        /* WHICH MACHINE AM I ON — a readout, never a control. Row 2 of column
           1, so it rides in the band's existing 44px next to the balance stack
           and costs no chrome. It is deliberately NOT keyed to any value or
           outcome (RG-C5): it names the machine and its published ceiling, the
           same two facts the help panel and the desktop caption already state,
           and it changes only when the player rotates the turntable. */
        .vend-tierbadge {
          /* Spans the identity AND money columns: the string is 166px wide and
             column 1 alone is 83px, so an inline badge silently ellipsised to
             "EASY · TIDE ..." — the ceiling, which is the half a new player
             needs, was the half that got cut. Row 2 under the two TEXT columns
             has 195px at 393w and 180px at 360w. */
          grid-column: 1 / span 2;
          grid-row: 2;
          font-family: ${b.mono};
          /* R10 · autisk nit: 11px, the floor r8 set for every small always-on
             string on this machine. The row-2 span is 195px at 393w and 180 at
             360w against a string that measures 174/164 at this size, so the
             ellipsis the badge exists to avoid stays 20px away. */
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.06em;
          line-height: 12px;
          color: var(--sk-ink-soft);
          min-width: 0;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          border-radius: 6px;
          /* ── R14 · R3 · THE BADGE ACKNOWLEDGES THE ROTATION ──────────────
             jesse: the arrows are ~350px from the badge, so pressing the
             turntable changed a word at the far end of the strip and nothing
             said so. One pulse of the badge's own LED ring, replayed by
             REMOUNTING the element on a key of the armed machine — no state,
             no timer, no cleanup.
             RG-C5: the trigger is a SELECTION STATE (which machine is armed,
             the same value the room glow and the turntable already follow),
             never an outcome, a value, a streak or a session; the timing is a
             module const; the animation is IDENTICAL on all three machines, so
             it cannot become a tell. And it is a BOX-SHADOW, never a transform
             — every rect gate in this repo (tier-diff at 0.00px, the portrait
             differential, no-pop) measures boxes, and a scale would move one. */
          animation: vendBadgePulse ${Mw}ms ease-out 1 both;
        }
        @keyframes vendBadgePulse {
          0% { box-shadow: 0 0 0 0 rgba(0,0,0,0); }
          40% { box-shadow: 0 0 0 2px var(--sk-accent-dim), 0 0 12px 1px var(--sk-accent-dim); }
          100% { box-shadow: 0 0 0 0 rgba(0,0,0,0); }
        }
        @media (prefers-reduced-motion: reduce) {
          .vend-tierbadge { animation: none; }
        }
        /* F7: the label STACKS over its value instead of sitting beside it.
           A stacked pair is as wide as its widest line rather than the sum of
           both, which is what buys the room to render every word at 12px or
           more inside a 44px strip — the old side-by-side pair only fitted at
           9-10px, the size the tester could not read. */
        .vend-topstrip-bal {
          grid-column: 2;
          grid-row: 1;
          justify-self: end;
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          font-family: "Geist Mono", ui-monospace, monospace;
          white-space: nowrap;
        }
        .vend-topstrip-cut { grid-column: 3; grid-row: 1 / span 2; display: flex; }
        .vend-topstrip > .vend-hwkey { grid-column: 4; grid-row: 1 / span 2; }
        .vend-topstrip-cut > button { font-size: 12px !important; padding: 0 9px !important; }
        /* Ink on cream (6.44:1) — the old #b7c1d0 was tuned for the dark wash
           this band no longer has. */
        .vend-topstrip-ballabel { letter-spacing: 0.1em; color: var(--sk-ink-soft); font-size: 12px; line-height: 13px; }
        /* The balance is an LED well here too (SPEC-INKHW C). It keeps the
           SAME 17px line box the plain span had, so band 1 does not grow and
           --vend-chrome is unaffected: the well's 1.5px borders and 1px
           padding are exactly the 17-15 of leading the span was already
           carrying. */
        .vend-topstrip-balval { font-size: 15px; line-height: 15px; padding: 0 7px; border-radius: 5px; }
        /* R15 · N2, the strip's smaller slot: the same flow rule, one size
           down (the strip's row is 44px), and — this is the constraint that
           fixes the numbers — the flow chain has to add up to the 20px the
           absolute version RESERVED, or portrait moves. 6 + 12 + 2 = 20, so
           every box in the portrait tree keeps the rect it had on HEAD
           (proved differentially by _orch-r13-portrait) while the air becomes
           a margin instead of a promise. */
        .vend-topstrip-balval.has-coin { padding-right: 2px; }
        .vend-topstrip-balval .vend-coinslot {
          flex-basis: 12px; width: 12px; height: 14px; margin-left: 6px;
        }
        .vend-topstrip-balval .vend-coinslot::after { height: 9px; width: 2.5px; }
        /* SMALL PHONES (<=380px): the four-item strip measured 381.8px of
           content at 360px wide, which pushed the help "?" right off the
           viewport — its centre returned null from elementFromPoint, i.e. an
           untappable control (blind mobile QA, 2026-08-31). Nothing is dropped
           and nothing shrinks below the touch floor: the two TYPE items give
           back their tracking and the CUTSCENE chip compresses its label, so
           every target keeps its >=44px box and lands inside the viewport.
           390px and 412px are above this breakpoint and render unchanged.
           Placed AFTER the base rules: a media query adds no specificity, so
           an !important base declaration later in the sheet would win. */
        @media (max-width: 380px) and (orientation: portrait) {
          .vend-topstrip { column-gap: 4px; padding-left: 8px; padding-right: 8px; }
          .vend-topstrip-mark { font-size: 12.5px; letter-spacing: 0.06em; }
          .vend-portrait-row > .vend-stepper-cluster { padding-left: 4px; padding-right: 4px; }
          /* The badge's row-2 span still measures 180px at 360w against a
             166px string, so it needs no special case here — only the tracking
             gives way, in line with the rest of this breakpoint. */
          .vend-tierbadge { letter-spacing: 0.03em; }
          /* The stack keeps BOTH lines >=12px at 360w — only the tracking and
             the chip padding give way here now. */
          .vend-topstrip-ballabel { letter-spacing: 0.04em; }
          .vend-topstrip-balval { font-size: 14px; }
          .vend-topstrip-cut > button {
            font-size: 12px !important;
            padding: 0 6px !important;
            letter-spacing: 0 !important;
          }
          /* PRICE/PACKS value truncation at 360w. The select box is 71px here
             (348 row − four 44px steppers − 30px of gaps, halved) and Chrome
             clips a native select's value against a UA inner box NARROWER than
             our computed content box — so measureText(value) < content does
             NOT prove it renders: "10.00" measures 39px inside a 50px content
             box and still lost its last glyph. Both declarations are needed,
             verified by screenshot against the ladder's WIDEST value (10.00),
             not the default: padding alone gave "10.0(", 12px type alone gave
             "10.0(", the pair gives "10.00". The BOX is untouched at 71px, so
             no target moves and no row reflows. Above this breakpoint the box
             is 86-97px and the base 13px / 0 20px 0 6px already fits. */
          .vend-portrait-row .vend-stepper-row > select,
          .vend-portrait-row .vend-stepper-row > input {
            /* R6: 15px >= the 14px affordance zone inherited above (the mark
               and its lead-in). The LEFT padding is what actually buys the
               clearance here — the value is left-aligned, so its right edge is
               padding-left + text width — and this is the 61px box, where the
               widest price ("10.00", 39.6px of Geist Mono at 12px/0.72
               tracking) clears the mark by 3.40px at padding-left 2 and by
               4.40px at 1. Measured on the live control, both ways. */
            padding: 0 15px 0 1px !important;
            font-size: 12px !important;
          }
        }
        /* ── F6 · the machine's code panel ───────────────────────────────────
           Plaque material, an LED well and real keys: the same borders, bevel
           and key faces as the price keys, so the slot picker reads as part of
           the cabinet instead of a translucent web bar laid over it. Two
           arrangements, ONE set of atoms: portrait gets the readout bar inside
           the rail (codes are punched on the glass itself there), desktop gets
           the full panel with the A-D / 1-5 keypad under the readout. */
        .vend-codepanel {
          /* Above the stage's decorative floor art. The plateau disc is an
             absolutely-positioned aria-hidden sibling EARLIER in the stage, so
             with both at z-index:auto the disc (positioned) painted over this
             panel (in-flow) and its dark ellipse swallowed half the label
             glyphs and washed the B/C/D key faces — the PAINT twin of the 2026-
             07-22 pointer-events defect (learning 19), which pointer-events
             :none cannot fix because that only governs hit-testing. z-index:2
             sits above the disc and below the settled (5) / rip (6) overlays,
             so the one-overlay-at-a-time rule and the help modal (30) are
             untouched. */
          position: relative;
          z-index: 2;
          margin-top: 8px;
          /* PADDING UNCHANGED, deliberately. The plate's inner width is what
             keypadColumns divides into 44px keys, so taking 8px a side for
             the fasteners would have dropped a whole column at 1440x900 (a key
             that is not painted is a slot that has to be punched on the
             keyboard instead). The screws are seated in the padding itself and
             it is the LABEL that steps around them. */
          padding: 9px 10px 10px;
          /* ── R15 · F4 · THE PANEL IS CONSOLE HARDWARE ─────────────────────
             It was the last surface on the machine still drawn from the old
             --tier-plaque-* channel: a plate with a hardcoded ink border, no
             fasteners, no lip and no seat — which is why it read as a card laid
             ON the machine rather than a panel bolted INTO it, and why it did
             not answer the OBSIDIAN lacquer the console beside it wears. It is
             the console's own material now, declaration for declaration: the
             same three-stop enamel face, the same --sk-line ink edge, the same
             SKIN_LIP top lip, the same --sk-shade underside and the same seat
             shadow. Per skin it changes with everything else on the pair,
             through the one registered-colour ease (SKIN_COLOR_VARS), so the
             turntable cannot leave a TIDE keypad under an OBSIDIAN console.
             The LED readout in the band and the cyan code well keep their dark
             faces: the wells are the money/state anchor and are CONSTANT across
             skins by law (SPEC-INKHW D2). */
          border: 2px solid var(--sk-line);
          border-radius: 12px;
          background: ${$0};
          box-shadow:
            inset 0 2px 0 ${od},
            inset 0 -3px 4px var(--sk-shade),
            0 6px 16px rgba(0,0,0,0.45);
          display: flex;
          flex-direction: column;
          gap: 7px;
        }
        /* TWO fasteners, the Card idiom rather than the console's four: the
           bottom corners of this plate are where the keypad's outer keys sit,
           and a screw there would be a 9px decoration inside a 44px touch
           target. Top corners only, in the plate's own padding. */
        .vend-codepanel > .vend-screw { position: absolute; }
        .vend-codepanel > .vend-screw.is-tl { top: 6px; left: 6px; }
        .vend-codepanel > .vend-screw.is-tr { top: 6px; right: 6px; }
        .vend-codepanel-label {
          font-family: "Geist Mono", ui-monospace, monospace;
          font-size: 12px;
          font-weight: 600;
          letter-spacing: 0.12em;
          /* Ink on enamel, the console's own legend colour — the amber
             --tier-label was tuned for the dark plaque this plate used to be
             and measures under 4.5:1 on cream. */
          color: var(--sk-ink);
          flex: 0 0 auto;
          /* Clear of the two corner fasteners (6px in, 9px across) without
             costing the keypad row a pixel of plate. */
          padding: 0 12px;
        }
        /* The LED well: a recessed dark readout on the plaque. Cyan is the
           player's own state (same accent the picked slot wears on the glass);
           the empty prompt sits in the neutral dimLift register. */
        .vend-led {
          flex: 1 1 auto;
          min-width: 0;
          font-family: "Geist Mono", ui-monospace, monospace;
          font-size: 14px;
          font-weight: 700;
          letter-spacing: 0.14em;
          line-height: 17px;
          color: #00F0FF;
          background: rgba(5, 7, 10, 0.9);
          border: 1px solid rgba(13, 15, 21, 0.95);
          border-radius: 7px;
          box-shadow: inset 0 2px 5px rgba(0,0,0,0.6);
          padding: 5px 9px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .vend-led.is-empty { color: #b7c1d0; }
        .vend-code-count {
          font-family: "Geist Mono", ui-monospace, monospace;
          font-size: 12px;
          font-weight: 700;
          letter-spacing: 0.08em;
          color: #b7c1d0;
          flex: 0 0 auto;
        }
        /* The keypad keys are the SAME mechanical cream key as the console's
           (SPEC-INKHW B): one key idiom on the whole machine. */
        .vend-key {
          font-family: "Geist Mono", ui-monospace, monospace;
          font-weight: 700;
          font-size: 14px;
          letter-spacing: 0.04em;
          min-height: ${In}px;
          min-width: ${In}px;
          padding: 0 10px;
          color: var(--sk-ink);
          border: 1.5px solid var(--sk-line);
          border-radius: 9px;
          background: ${id};
          box-shadow: ${sd};
          cursor: pointer;
          touch-action: manipulation;
        }
        /* R18: raised, quiet — see the opacity note on SmallBtn. */
        .vend-key:disabled { opacity: 0.62; cursor: default; }
        /* Engaged = a teal LED ring in the key's groove; the cap stays cream
           (fixed skeleton), exactly like the console's other keys. */
        .vend-key[aria-pressed="true"] {
          box-shadow:
            inset 0 0 0 2px var(--sk-accent),
            inset 0 0 9px var(--sk-accent-dim),
            0 0 12px var(--sk-accent-dim),
            ${sd};
        }
        .vend-key-clear { font-size: 12px; padding: 0 12px; }
        /* ── R6 · autisk r4 finding 5: NO GLYPH IS EVER SLICED ──────────────
           The keypad is 9 keys at the 44px touch floor plus 8 gaps and the
           shelf/column separator: 9*44 + 8*6 + 10 = 460px. The panel's inner
           width is the stage column minus its own padding, which is 370.4px at
           1366x768 and 392.3px at 1280x800, so on both of those folds the row
           overhung the plaque and the panel's edge cut key "4" through the
           middle of the glyph (89.6px of overhang at 1366, 67.7px at 1280).

           Both levers that would actually FIT the row are frozen by Tim call
           (h): the 44px key and the panel width. And the row does not fit even
           with the gaps taken to zero — 9*44 = 396 > 370.4 and > 392.3 — so
           this is arithmetic, not tuning.
           A second ROW was measured and rejected on the fold, not on the
           canvas: the canvas is sized by the shell's grid formula
           (min(560, (100dvh - 250) * 0.6842 + 40)) and does NOT shrink when
           the panel grows, so SLOT_PICK_MIN_CANVAS_PX stays clear (354.4px at
           1366, 376.3px at 1280) — but the panel already ends 6px above the
           root's bottom padding on both folds, so a +50px row would land
           44-50px BELOW the fold and break the standing keypad-in-fold gate.

           So: wrap (a key that cannot fit WHOLE leaves the line rather than
           being cut) and clip (the panel never paints outside its own plaque).
           On 1440x900 and 1920x1080 all nine fit on one line and nothing here
           changes at all. On 1366x768 columns 4-5 and on 1280x800 column 5 are
           not painted — every slot stays pickable on the glass and on the
           physical keyboard (A-D then 1-5), both of which are live and
           unconditional. This is a HOLDING fix for Tim call (h), not a
           resolution of it. */
        .vend-keypad {
          display: flex;
          align-items: center;
          gap: ${Mn}px;
          /* The guard, not the plan: keypadColumns already drops any key that
             cannot fit whole, so this should never fire. If a font fallback or
             a browser zoom ever puts the line 1px over, a key LEAVES the line
             instead of being cut through its glyph. */
          flex-wrap: wrap;
          row-gap: ${Mn}px;
        }
        .vend-keypad-gap { flex: 0 0 ${Eu}px; }
        .vend-key-row, .vend-key-col { flex: 1 1 ${In}px; }
        /* The readout bar lives in the rail in EVERY layout. */
        .vend-codebar { display: flex; align-items: center; gap: 8px; width: 100%; min-width: 0; }
        .vend-disclosure-slot {
          min-height: 14px;
          font-family: "Geist Mono", ui-monospace, monospace;
          font-size: 11px;
          letter-spacing: 0.06em;
          color: #9aa3b2;
          text-align: center;
          line-height: 14px;
        }
        /* Desktop / landscape twin of the portrait slot (fb-d item 3). Height
           is reserved in every state, so nothing reflows when the line appears
           or disappears; nowrap plus a font step makes the two-line wrap
           measured at 852x393 (43 chars needed ~317px in a 300px column)
           structurally impossible instead of merely unlikely. */
        .vend-disclosure-slot-desk {
          min-height: 18px;
          line-height: 18px;
          margin-top: -4px;
          white-space: nowrap;
          overflow: hidden;
          /* 43 chars + plaque padding must clear the narrowest control column
             (300px in compact landscape): 43 x 10 x 0.651 + 14 = 294px. */
          font-size: 10px;
          letter-spacing: 0.04em;
        }
        .vend-disclosure-slot-desk > span {
          /* Dark plaque: 11px dim grey was being asked to carry over a
             translucent seam with the lit cabinet behind it. */
          display: inline-block;
          max-width: 100%;
          padding: 0 7px;
          border-radius: 5px;
          background: rgba(6, 8, 12, 0.92);
          color: #b7c1d0;
        }
        .vend-stepper-cluster { flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
        .vend-stepper-cluster > .vend-stepper-label {
          font-family: "Geist Mono", ui-monospace, monospace;
          /* F7 12px floor. Costs ~3px of portrait chrome, which the control
             zone's margin-top:auto slack absorbs (re-measured at all four
             reference viewports; the cabinet width is unchanged). */
          font-size: 12px;
          line-height: 14px;
          font-weight: 600;
          letter-spacing: 0.12em;
          /* These two labels float on the ROOM, not on a card, so they cannot
             inherit --tier-label (which is now ink, for cream plates — the
             first render put dark ink on the dark backplate and the words
             vanished). They get their own small CREAM NAMEPLATE instead: the
             same enamel the console is made of, ink text on it at 13.20:1,
             sized to the words so the control zone keeps its no-plank read. */
          color: var(--sk-ink);
          align-self: flex-start;
          max-width: 100%;
          background: linear-gradient(180deg, var(--sk-hi) 0%, var(--sk-lo) 100%);
          border: 1px solid var(--sk-line);
          border-radius: 5px;
          padding: 0 6px;
          box-shadow: 0 1px 2px rgba(0,0,0,0.5);
        }
        .vend-stepper-cluster > .vend-stepper-row { gap: 6px !important; }
        /* Band 4 — money strip: text only, no wells, no borders, sitting ON the
           scene (transparent top edge). Non-interactive, so pointer-events are
           off (learning 19: nothing decorative may ever eat a press). */
        .vend-moneystrip {
          position: fixed;
          left: 0;
          right: 0;
          bottom: 0;
          z-index: 4;
          pointer-events: none;
          /* R16 · item 9. Same floor as the top strip: the compliance line's
             glyph box measured 4px off the last row, which holds, but it held
             by the strip's own 3px rather than by anything that says "keep off
             the edge". max() states it, and it is the term that grows on a
             device with a home indicator. */
          padding: 3px 10px max(${cw}px, env(safe-area-inset-bottom, 0px));
          text-align: center;
          background: linear-gradient(180deg, rgba(4, 6, 9, 0) 0%, rgba(4, 6, 9, 0.72) 48%, rgba(4, 6, 9, 0.92) 100%);
        }
        .vend-money-line {
          font-family: "Geist Mono", ui-monospace, monospace;
          font-size: 12px;
          letter-spacing: 0.06em;
          color: #b7c1d0;
          line-height: 16px;
        }
        /* SPEC-INKHW C: the two live numbers become amber LED on a dark well,
           the same readout material as every other money digit on the console.
           The strip itself is the SACRED ANCHOR — same fixed position, same
           padding, same two lines, same pointer-events:none; only the numbers
           change material. The well is sized to the 16px line box the plain
           <b> already occupied (14px of leading + 2 x 1px border), so the
           strip's measured height does not move; --vend-strip re-measures
           through the ResizeObserver either way. */
        .vend-money-line b {
          display: inline-block;
          font-weight: 700;
          line-height: 14px;
          padding: 0 6px;
          border: 1px solid var(--sk-line);
          border-radius: 5px;
          background: linear-gradient(180deg, #090b0e 0%, ${b.well} 100%);
          box-shadow: inset 0 1px 3px rgba(0,0,0,0.8);
          color: ${b.amber};
          text-shadow: 0 0 6px ${b.amberGlow};
          letter-spacing: 0.06em;
        }
        .vend-money-line b.vend-money-max { color: ${b.amber}; }
        /* ONE line, always. The compliance line is 50 monospace characters; at
           11px it needs ~352px and wrapped to two lines on a 360px phone,
           which is what made the strip overflow its reserve. It now scales
           DOWN with the viewport instead of wrapping (11px is still the size
           at 390px and up, so the reference viewports are unchanged), and
           nowrap makes the regression structurally impossible. The ramp gives
           back 1px of type per 20px of missing width — 9.5px at 360, which is
           the size the desktop plaque already uses for this same line — so the
           fit has ~30px of slack instead of landing exactly on the box edge.
           Floored at 9.5px (raised from 9px, F7): that is the size the desktop
           plaque already uses for this same line, and the ramp reaches it
           exactly at 360px — the narrowest phone in the gate set. */
        /* R14 · F3. The size ramp is GONE and the TRACKING ramps instead.
           The line is a compliance claim, so 9.5px at 360w — the narrowest
           phone in the gate set, and the one most likely to be a real player's
           screen — was the wrong thing to spend on the fit. 11px flat; the
           50-char line needs 330px of glyph at Geist Mono's 0.6em advance, and
           what buys the last few pixels at 360w is the letter-spacing, which
           costs a reader nothing and a measurement everything. Measured at
           360x740 in _orch-r14-D-census.mjs: one line, no ellipsis, 11px. */
        .vend-money-legal {
          font-family: "Geist Mono", ui-monospace, monospace;
          font-size: 11px;
          letter-spacing: clamp(0.004em, calc(0.04em - (390px - 100vw) * 0.013), 0.04em);
          color: #828c9c;
          line-height: 15px;
          white-space: nowrap;
        }
        /* ── F8 · DESKTOP: LAST VENDS inside the fold ────────────────────────
           The tester had to scroll the page to see the history at all. The
           control column is now viewport-aware: trimmed page padding, tighter
           card rhythm and a column capped to the fold, with LAST VENDS holding
           its own scroll so the list STARTS above the fold and the rest is
           reachable inside the card instead of down the page. Complement of
           the two max-width:940px blocks, so portrait and compact landscape
           are untouched. */
        @media ${aw} {
          .vend-root {
            padding-top: 16px !important;
            padding-bottom: 20px !important;
            /* THE cabinet canvas width, published once. The stage, the
               turntable, the side console, the shared plateau and the right
               turntable arrow are ALL derived from this single expression, so
               the console cannot drift from the cabinet it is bolted to. It is
               the same height-driven min() blocker B1 introduced; nothing about
               the cabinet's size changes, it just has a name now. */
            --vend-cab: min(
              ${ja}px,
              calc((100dvh - ${O0}px) * ${oa.toFixed(6)}),
              calc((100vw - ${mi}px) / ${Fr.toFixed(6)})
            );
          }

          /* == R19 - THE DESKTOP COMPOSITION ===============================
             Tim: "op desktop versie heb je heel veel ruimte, alignment is nog
             niet goed." Five faults, measured by autisk on the r17 dist, and
             every one of them is the same fault seen from a different side:
             the layout was written for a LAPTOP fold and then let a desktop
             fold's surplus fall on the floor.
               A1  the pair froze at 721x700 above 1010px of height (13.7% of a
                   2560x1440 screen);
               A2  the composition was pinned to the top (content-block midY
                   -211px vs the viewport at 2560x1440, 456px of dead floor);
               A4  the ENTER CODE readout and the SLOT CODE keypad were two
                   plates STACKED under the pair, 80px inboard of its painted
                   edges - the one arrangement the approved composition
                   reference (option-2) does not have;
               A3  and because the room plate's min-cover clamp grows about the
                   cabinet, a frozen pair in a growing viewport put the painted
                   niche at 2.1x the pair.
             They are fixed together because they are one object: give the pair
             the height, take the plates out from under it, stand the plates
             beside the console as the THIRD PANEL, and centre the whole group.
             ----------------------------------------------------------------
             A1 - THE CAP. Same three-term min() as above, three terms changed:
               - the cap is a clamp, not a constant: never below the native 520
                 (so no fold that already rendered at native shrinks), 62% of
                 the fold's height in between, and a hard CAB_CSS_MAX ceiling
                 because the canvas' supersampled backing store is what makes a
                 non-native size CRISP and that store is bounded at 2x;
               - CHROME_WIDE_PX, not CHROME_FULL_PX: the two plates that took
                 190px of the budget are not under the pair any more. Note that
                 CHROME_FULL_PX is untouched - it also derives CAB_TIER_CAP,
                 which sizes every COMPACT fold, and compact stays pixel-
                 identical to r18 by construction rather than by promise;
               - (R21) the width term is the pair's own side chrome again:
                 there is no third plate to reserve. wideFoldFor() evaluates
                 this same expression in JS (wideCabFor) and compares it to
                 KEYPAD_CONSOLE_MIN_CAB. */
          .vend-root.vend-wide {
            --vend-cab: min(
              clamp(${ja}px, ${B0}dvh, ${j0}px),
              calc((100dvh - ${cd}px) * ${oa.toFixed(6)}),
              calc((100vw - ${mi}px) / ${Fr.toFixed(6)})
            );
            /* R19c · item 1: the receipt's scale, cab/520 floored at 1. */
            --vend-cs: max(1, tan(atan2(var(--vend-cab), ${ja}px)));
          }
          /* R19c · item 6 · CENTRE THE PAIR, NOT THE STAGE BOX. The shell
             centres the stage's MARGIN box; the stage carries the status rail
             under the canvas, so the pair sat 45-53px above the viewport's
             midline on every wide fold (autisk). A top margin equal to what
             hangs under the canvas (+ the body's 12/760 offset inside the
             canvas, + the root's 16/20 pad asymmetry) makes the margin box
             symmetric about the body.
             ORCHESTRATOR-CALL LCENTRECOST: the full margin would cost cabinet
             on height-bound folds (665 -> 598 at 1920) and Tim's complaint is
             EMPTY SPACE, so the margin is clamped to the fold's height slack
             (100dvh - CHROME_WIDE_PX - canvas height) and can never shrink
             --vend-cab: 1920/1440/1366x768 keep r19b's cabinet and their
             ~50px-high pair; 2560 (cab capped at 780, 192px of slack) centres. */
          .vend-wide .vend-stage {
            margin-top: max(
              0px,
              min(
                calc(${_w}px + var(--vend-cab) * ${Rw.toFixed(6)}),
                calc(100dvh - ${cd}px - var(--vend-cab) * ${(760/520).toFixed(6)})
              )
            );
          }
          /* A2 - THE COMPOSITION IS CENTRED, NOT HUNG FROM THE TOP.
             align-items:flex-start on the shell plus a 16px root padding is
             what put the content block 31px above the viewport centre at
             1920x1080 and 211px above it at 2560x1440, with the whole surplus
             pooled as dead floor UNDER the machine. The root is already a
             centring flex container on the horizontal axis; this is the same
             declaration on the other one. The compact tier resets it (see the
             MQ_CONSOLE_COMPACT block) so those folds stay byte-identical. */
          @media (min-height: ${Et}px) {
            .vend-root.vend-attached { align-items: center; }
            .vend-attached .vend-shell { align-items: center; }
          }
          /* B4 - THE ARROWS BELONG TO THE MACHINE, NOT TO THE STAGE BOX.
             top:44% is an INLINE style resolving against .vend-stage, and
             the stage box includes everything mounted under the cabinet - so
             the arrows sat 80-91px BELOW the pair's own midline, and by a
             different amount on every fold. Written in the SAME coordinate
             system .vend-console positions itself in (cabinet-canvas fractions
             of --vend-cab), so the arrows track the machine body's midline
             exactly, at every size, with nothing to re-measure.
             !important because the value it replaces is inline.
             R19c · item 7 (orchestrator lifted the compact freeze for exactly
             these two boxes): the rule is no longer gated on the FULL tier -
             the compact folds had the same +22/+22/+25px error (1280x720,
             1366x760, 1024x600) from the same inline 44%. */
          .vend-attached .vend-arrow {
            top: calc(
              var(--vend-cab) * ${(Ne.top+Ne.h/2).toFixed(6)} - ${eo/2}px
            ) !important;
          }
          /* R21: the stage keeps the BASE margin-right (console + seam) on a
             wide fold - the pair alone is the object on screen and it is what
             is centred. r19's extra reserve for the third plate is gone with
             the plate. */
          /* ── R21 · THE SLOT-CODE GROUP IS CONSOLE HARDWARE ────────────────
             Tim on the r19-r20 third plate: "ik vind de extra plate niet heel
             mooi, graag in betting dashboard toevoegen". On a fold whose
             console can hold it (wideFoldFor: --vend-cab >=
             KEYPAD_CONSOLE_MIN_CAB) the legend, the ENTER CODE row, the two
             authored key rows and the hint are ONE recessed sub-plate in the
             console - the .vend-console-subplate material, fasteners and seat
             the PRICE / PACKS / TOTALS group wears - seated between that group
             and VEND. The rows are the r19 plate's: shelves A-D over columns
             1-5 (the separator that is 10px of air on a one-line keypad is a
             full-width break here), every key its own 44px cap, no stretch.
             The readout well takes the row's full 44px (the FULL-tier
             .vend-codebar .vend-led rule below stretches it to CLEAR). */
          .vend-console-slotcode > .vend-codepanel-label {
            display: flex;
            flex-direction: column;
            align-items: center;
            text-align: center;
            line-height: calc(15px * var(--vend-ts, 1));
          }
          .vend-console-slotcode > .vend-codebar { min-height: ${In}px; }
          /* The group's rhythm is the keypad's own 6px row gap (the money
             sub-plate keeps its 8: three labelled instruments). The row BREAK
             carries the gap itself (row-gap 0, break = KEYPAD_GAP_PX tall):
             as a wrapped 0px item it took a row-gap on both sides and the two
             rows measured 100px, not 44 + 6 + 44. */
          .vend-console-slotcode.vend-console-subplate { gap: ${Mn}px; }
          .vend-console-slotcode > .vend-keypad { justify-content: center; row-gap: 0; }
          .vend-console-slotcode .vend-keypad-gap { flex: 0 0 100%; height: ${Mn}px; }
          .vend-console-slotcode .vend-key-row,
          .vend-console-slotcode .vend-key-col { flex: 0 0 ${In}px; }
          /* The hint: two authored nowrap halves stacked (the longer half is
             33 glyphs = 237.6px at 12px Geist Mono; the group's inner width is
             ~306px at 1920x1080), tracking 0, the soft-ink register. It is the
             machine's soft instruction, not a legend; the census floor is 11. */
          .vend-console-slotcode > .vend-codehint {
            margin: 0;
            display: flex;
            flex-direction: column;
            align-items: center;
            font-size: 12px;
            line-height: 15px;
            letter-spacing: 0;
            color: var(--sk-ink-soft);
          }
          /* R19c · item 3 / R21: no wide override for ▶. The base
             .vend-attached .vend-arrow-next rule seats it PAIR_ARROW_GAP_PX
             off the console - the mirror of ◀ off the cabinet - and nothing
             stands beyond it any more. */
          /* C1 - AN EMPTY BAND DOES NOT KEEP A 100px BOX. With the readout and
             the hint hosted by the plate, the rail under the pair is a status
             band and nothing else, so its reserve is one chip row. Constant
             across every phase - the cabinet's size is derived from it, and a
             band that resized at the start of a vend would resize the machine.
             This is one half of the 190px A1 reclaims; the code panel's 98px
             is the other. */
          .vend-wide .vend-rail { height: ${cc}px !important; }
          /* A4 - THE NARROW-FOLD FALLBACK. No room for a third plate, so the
             two plates stay under the pair - but they SPAN IT. They used to be
             the stage box (cabinet + 40) painted 80px inboard of the pair's
             edges on each side, i.e. aligned to nothing on screen. Left edge =
             the cabinet body's painted left edge, width = the pair's painted
             width: one grid, and the keypad finally gets the inner width to
             paint all five column keys on a 1366x768 laptop (Tim call h).
             The PAIR_MID_SHIFT paint shift goes with the old geometry - these
             boxes are now written against the pair directly, so shifting them
             onto it a second time would double-count it. */
          @media (min-height: ${Et}px) {
            .vend-attached .vend-rail,
            .vend-attached:not(.vend-wide) .vend-codepanel {
              box-sizing: border-box;
              left: 0;
              width: calc(var(--vend-cab) * ${Fr.toFixed(6)});
              margin-left: calc(
                (100% - var(--vend-cab)) / 2 + var(--vend-cab) * ${ke.left.toFixed(6)}
              );
              margin-right: 0;
            }
          }
          /* B5 - ONE INSET, NOT TWO. The code bar was seated 11px inside its
             band (10 of padding + a 1px border) and the keypad 12px inside its
             plate (10 + a 2px ink line), so two stacked plates disagreed about
             their own left edge by a pixel. One const, read by both. */
          @media (min-height: ${Et}px) {
            .vend-attached .vend-rail {
              padding-left: ${Su-1}px !important;
              padding-right: ${Su-1}px !important;
            }
          }
          /* C5 + C6 - ONE KEY ATOM, ONE WELL. The CLEAR key was a 64x44 box
             carrying 12px type beside 44px keys carrying 14px, and the ENTER
             CODE well was a 29px readout floating inside a 44px bar. The well
             takes the bar's full height (it is the READOUT of the row it is
             in, not a label sitting on it) and every key face on the machine
             is one size - see KEY_FACE_PX. */
          @media (min-height: ${Et}px) {
            .vend-codebar .vend-led {
              align-self: stretch;
              display: flex;
              align-items: center;
            }
            /* B6 · ONE KEY FACE. 14px on the keypad, 12 on CLEAR, 16 on the
               help key and 11 on the machine keys were four sizes on one 44px
               atom. Stated on the FULL landscape tier only: portrait mounts
               CLEAR from this same atom and portrait is frozen this round. */
            .vend-attached .vend-key,
            .vend-attached .vend-key-clear { font-size: ${Nr}px; }
          }
          /* B1 - THE CONSOLE'S CONTENT IS SIX GROUPS, AND ONLY THE AIR BETWEEN
             THEM GROWS. Measured on the r17 dist: 136px of empty cream under
             the compliance line at 1920x1080 (content top-anchored). The first
             r19 pass answered with space-between over all 13 children, which
             put 60-100px between a label and the well it labels — a stretched
             list, not a plate. Now (see ConsoleGroup in the JSX): the stack is
             six groups with a fixed CONSOLE_GROUP_GAP_PX inside each, and the
             SPACERS between them (.vend-console-air) are the only flexible
             boxes — capped at CONSOLE_AIR_MAX_PX so two groups never drift
             further apart than one key height. Past that cap the two EDGE
             spacers (uncapped, equal grow) take the rest, so the surplus lands
             as symmetric top/bottom padding and the foot group stays ANCHORED
             near the bottom fasteners. Under the cap every spacer floors at the
             group gap, so the tightest FULL fold reads exactly as one 6px
             rhythm. flex-start, not center: a centred flex column clips its
             own overflow at the top, and this plate's overflow contract is
             "a control scrolls into reach". The compact tier is not built with
             groups at all, so it is byte-identical to r18. */
          @media (min-height: ${Et}px) {
            .vend-attached .vend-console {
              /* R19b: fixed edge air, ALL surplus between the groups up to the
                 cab-linear cap, remainder split to the edges. safe center
                 falls back to start when the stack overflows, so the scroll
                 contract holds. */
              justify-content: safe center;
              gap: 0;
              padding: ${_u}px ${V0}px ${_u}px;
            }
            .vend-console-group {
              flex: 0 0 auto;
              min-width: 0;
              display: flex;
              flex-direction: column;
              gap: ${Ru}px;
            }
            /* The foot may give up height (LAST VENDS scrolls inside it)
               rather than push the plate into a scrollbar. */
            .vend-console-group.is-foot { flex: 0 1 auto; min-height: 0; }
            .vend-console-group.is-foot .vend-console-history {
              flex: 0 1 auto;
              max-height: 96px;
            }
            .vend-console-air {
              flex: 1 1 0;
              min-height: ${Ru}px;
              max-height: calc(var(--vend-cab) * ${Lw});
            }
            /* THE SUB-PLATE: PACK PRICE, PACKS and TOTAL / MAX WIN seated
               together in a recessed, screwed panel — the preview's own
               sub-panel — in the console's material family (ink line, seat
               shadow, --sk-lo face) so the three money facts read as ONE
               instrument. The two fasteners sit in the top padding, above the
               first label; the wells keep their own inset. On a NARROW FULL
               console (.is-compact, the width flag) the chrome is dropped and
               the group is bare: 19px of inset there would cost the TOTAL and
               MAX WIN wells their r16 worst-case floor. */
            .vend-console-subplate {
              position: relative;
              box-sizing: border-box;
              padding: 13px ${W0}px 8px;
              /* 8, not the 6 of the other groups: three labelled instruments
                 in one recess need a hair more air or a label reads as the
                 caption of the well ABOVE it. */
              gap: 8px;
              border: ${U0}px solid var(--sk-line);
              border-radius: 9px;
              background: linear-gradient(180deg, var(--sk-lo) 0%, var(--sk-face) 100%);
              box-shadow:
                inset 0 2px 4px var(--sk-shade),
                inset 0 -1px 0 rgba(255,255,255,0.5);
            }
            .vend-console-subplate > .vend-screw { position: absolute; }
            .vend-console-subplate > .vend-screw.is-tl { top: 4px; left: 4px; }
            .vend-console-subplate > .vend-screw.is-tr { top: 4px; right: 4px; }
            .vend-console.is-compact .vend-console-subplate {
              padding: 0;
              border: 0;
              border-radius: 0;
              background: none;
              box-shadow: none;
            }
            .vend-console.is-compact .vend-console-subplate > .vend-screw { display: none; }
          }
          /* The NON-WIDE FULL folds keep the r7/r8 short-fold trims — the
             grouped rhythm above is written for a console that has surplus to
             spend, and these have none: with 6px groups the 1024x768 stack ran
             25px into a scrollbar. R21: keyed on the layout, not on a height.
             The r19 trim stopped at 880px because every non-wide fold then was
             that short; with the third plate gone 1440x900 (cab 444.7, console
             598.7) is non-wide too and its foot measured 15.5px compressed under
             the 20px edge air + 6px groups — the compliance line was the thing
             giving way. The 800px block below keeps its own tighter trim. */
          @media (min-height: ${Et}px) {
            .vend-attached:not(.vend-wide) .vend-console { padding: 8px 8px 8px; }
            .vend-attached:not(.vend-wide) .vend-console-group { gap: 3px; }
            .vend-attached:not(.vend-wide) .vend-console-air { min-height: 3px; }
          }
          @media (min-height: ${Et}px) and (max-height: 800px) {
            .vend-attached:not(.vend-wide) .vend-console { padding: 6px 8px 6px; }
            .vend-attached:not(.vend-wide) .vend-console-group { gap: 1px; }
            .vend-attached:not(.vend-wide) .vend-console-air { min-height: 1px; }
          }
          /* B2 - THE BALANCE WELL SHARES THE ROW'S RIGHT STOP. The well grew
             to whatever "USDC" left it (right edge 979.58 at 1440x900) while
             every stepper value box and the CUTSCENE key stop at 966.27,
             44 + 6 short of the plate's inner edge because that is where the
             trailing key starts. The well takes exactly that width now, so the
             money readouts line up as a column and the unit sits in the key
             slot beside it. */
          @media (min-height: ${Et}px) {
            .vend-attached .vend-console-balrow .vend-ledwell {
              /* border-box, because the well is CONTENT-box everywhere else on
                 the machine: a content-box flex-basis lands the painted edge
                 18px past the number it was given (8 of padding and 1.5 of rim
                 on each side), which is exactly the miss this item is about. */
              box-sizing: border-box;
              flex: 0 0 calc(100% - ${eo+6}px);
            }
          }
          /* B3 - EQUAL COLUMNS. TOTAL and MAX WIN were sized by what each fact
             CAN say (r16), which is right when the plate is 164px wide and
             wrong when it is 246px: two unequal wells beside each other read as
             a mistake once there is room for both. Equal on the WIDE layout
             only - narrow FULL folds still cannot hold 2 x 84px of well, and
             COMPACT keeps r17's split, which measured -7.44px at 1024x600. The
             min-width keeps r16's worst case ("200000.00") as a floor rather
             than trusting the division. */
          .vend-wide .vend-console-totals > .vend-console-tot:first-child,
          .vend-wide .vend-console-totals > .vend-console-tot:last-child {
            flex: 1 1 0;
            min-width: ${or(qo,nl)}px;
          }
          /* C4 - THE DISCLOSURE ROW JOINS THE RHYTHM. -2px turned the console's
             own 6px gap into 4 under the CTA - the one place on the plate where
             the vertical rhythm broke, and directly under its biggest control. */
          @media (min-height: ${Et}px) {
            .vend-console .vend-disclosure-slot-desk { margin-top: 0; }
          }
          /* R19b - TYPE SCALE ON THE FULL TIER. Every face below is written as
             its r19 size x --vend-ts (1.0 at cab 520 -> 1.3 at cab 780); line
             heights scale with them so no glyph is clipped. !important where
             the value it replaces is !important or inline (Led's size prop). */
          @media (min-height: ${Et}px) {
            /* Defined ONCE on the root so every plate, the rail's code bar
               and the console read the same factor - a scoped definition left
               the non-wide fold's CLEAR key at the inherited 16px (invalid
               calc -> unset), which wrapped the legend and grew the page 20px. */
            .vend-root.vend-attached { --vend-ts: clamp(1, calc(1 + (tan(atan2(var(--vend-cab), ${ja}px)) - 1) * ${Ow.toFixed(4)}), ${Y0}); }
            .vend-attached .vend-console-key > button { font-size: calc(${Tu}px * var(--vend-ts)) !important; }
            .vend-attached .vend-console-row .vend-hwkey { font-size: calc(11px * var(--vend-ts)) !important; }
            .vend-attached .vend-console-row > .vend-hwkey:last-child { font-size: calc(${Nr}px * var(--vend-ts)) !important; }
            .vend-attached .vend-key,
            .vend-attached .vend-key-clear { font-size: calc(${Nr}px * var(--vend-ts)); }
            .vend-attached .vend-console-brand { font-size: calc(11px * var(--vend-ts)); line-height: calc(12px * var(--vend-ts)); }
            .vend-attached .vend-console-mark { font-size: calc(clamp(14px, var(--vend-cab) * 0.048, 21px) * var(--vend-ts)); }
            .vend-attached .vend-console-ballabel { font-size: calc(12px * var(--vend-ts)); line-height: calc(13px * var(--vend-ts)); }
            .vend-attached .vend-console-balrow { font-size: calc(12px * var(--vend-ts)); }
            .vend-attached .vend-console-balrow .vend-ledwell { font-size: calc(15px * var(--vend-ts) * var(--vend-fit, 1)) !important; }
            /* THE STEPPER LABELS take half the factor (1.15 at cab 780): at the
               full 1.3 "PACKS THIS VEND · MAX 20 AT ONCE" broke onto its
               authored second line at 1920x1080 where HEAD set it on one. */
            .vend-attached .vend-console-label { font-size: calc(12px * (1 + (var(--vend-ts) - 1) * 0.5)); line-height: calc(14px * (1 + (var(--vend-ts) - 1) * 0.5)); }
            .vend-attached .vend-console-tot > span:first-child { font-size: calc(12px * var(--vend-ts)); line-height: calc(13px * var(--vend-ts)); }
            .vend-attached .vend-console-tot .vend-ledwell { font-size: calc(12px * var(--vend-ts) * var(--vend-fit, 1)) !important; }
            .vend-attached .vend-console .vend-cta { font-size: calc(clamp(11px, var(--vend-cab) * 0.0305, 16px) * var(--vend-ts)) !important; line-height: calc(${dd}px * var(--vend-ts)); }
            .vend-attached .vend-console .vend-cta .vend-ledwell { font-size: calc(14px * var(--vend-ts) * var(--vend-fit, 1)) !important; line-height: calc(${hu}px * var(--vend-ts)); }
            .vend-attached .vend-console .vend-machine-caption { font-size: calc(12px * var(--vend-ts)); line-height: calc(14px * var(--vend-ts)); }
            .vend-attached .vend-console-legal { font-size: calc(11px * var(--vend-ts)); line-height: calc(12px * var(--vend-ts)); }
            .vend-attached .vend-codepanel-label { font-size: calc(12px * var(--vend-ts)); line-height: calc(15px * var(--vend-ts)); }
            /* THE ENTER CODE ROW takes 30% of the factor (1.09 at cab 780), not
               1.3: readout + count + CLEAR share a 244px plate and the row's
               arithmetic (18 + 103.6s well, 24.5s count, 41.6s + 24 CLEAR,
               16 of gaps) leaves the full factor 40px short - the census
               caught "ENTER CODE" ellipsised at 1920 and 2560. */
            .vend-attached .vend-codepanel,
            .vend-attached .vend-console-slotcode { --vend-ts-row: calc(1 + (var(--vend-ts) - 1) * 0.3); }
            .vend-attached .vend-codepanel .vend-led,
            .vend-attached .vend-console-slotcode .vend-led { font-size: calc(14px * var(--vend-ts-row)); line-height: calc(17px * var(--vend-ts-row)); }
            .vend-attached .vend-codepanel .vend-code-count,
            .vend-attached .vend-console-slotcode .vend-code-count { font-size: calc(12px * var(--vend-ts-row)); }
            /* R19c · item 5: CLEAR is a KEY FACE and takes the full factor
               like A-D / 1-5 beside it (autisk: 14.17 beside 16.9 in identical
               caps). Its side padding gives back what the face gains so the
               ENTER CODE well keeps its width (12 -> 8; the cap stays >= 44). */
            .vend-attached .vend-codepanel .vend-key-clear,
            .vend-attached .vend-console-slotcode .vend-key-clear { font-size: calc(${Nr}px * var(--vend-ts)); padding: 0 8px; }
            /* R19c · item 5: the stepper - / + are the same 44px cap as the
               key faces and were pinned at 13px beside 16.9px digits. */
            .vend-attached .vend-console-block .vend-stepper-row > button { font-size: calc(${Nr}px * var(--vend-ts)) !important; }
            /* The two typed/picked money boxes carry their 15px inline (the
               shared selectStyle atom) - scaled here with the wells beside them. */
            .vend-attached .vend-console .vend-select,
            .vend-attached .vend-console .vend-priceinput { font-size: calc(15px * var(--vend-ts)) !important; }
            .vend-attached .vend-codepanel .vend-codehint { font-size: calc(12px * var(--vend-ts)); line-height: calc(15px * var(--vend-ts)); }
            /* R19c · item 4 / R21: in the console GROUP the hint is two
               authored nowrap halves at 12px (see the .vend-console-slotcode
               .vend-codehint rule) - the scaled size cannot hold the 33-glyph
               half beside the console's inner width on every wide fold. */
            .vend-attached .vend-console-slotcode .vend-codehint { font-size: 12px; line-height: 15px; }
          }
          /* R19c · item 1 · THE RECEIPT IS THE CABINET'S CARD. Positioner =
             the cabinet BODY exactly (it used to stop at the console's left
             edge minus 10, i.e. the seam's width past the body: 8.66px of
             off-centre at 1920). Card top on r17's line (281.5/520 of the
             canvas under its top), the card itself r17's design scaled by
             --vend-cs about its top-centre: width, type, chips, COLLECT and
             the card->plateau air all keep r17's proportion to the cabinet.
             transform, not zoom: the chip balancer mixes clientWidth with
             Range rects, which zoom would put in two coordinate spaces. */
          .vend-root.vend-wide .vend-settled-pos {
            box-sizing: border-box;
            /* Seated from the BOTTOM: the card's floor sits r17's 125/520 of
               the cabinet above the plateau on EVERY wide fold, and the card
               grows upward from there. (Top-seated, a fold whose cabinet is
               under the native 520 - 1366x768 at 391 - put the unscalable
               307px card 1px INTO the plateau.) The positioner ends
               max(panel-h, legal-h) above the stage's floor; what is left of
               the below-canvas band plus the canvas' own foot is the padding. */
            align-items: flex-end !important;
            padding-bottom: calc(
              ${G0}px - max(var(--vend-panel-h, 0px), var(--vend-legal-h, 0px)) +
              var(--vend-cab) * ${(760/520-Nw).toFixed(6)}
            );
            right: calc((100% - var(--vend-cab)) / 2 + var(--vend-cab) * ${(1-Ne.bodyRight).toFixed(6)}) !important;
          }
          .vend-root.vend-wide .vend-settled-pos > .vend-receipt {
            /* border-box, so the width IS the painted card and the max-height
               IS the box that has to fit: content-box let a 20-pack card at
               1366x768 stand its 23px of padding + rim 7px above the cabinet. */
            box-sizing: border-box;
            width: min(${Aw}px, calc(var(--vend-cab) * ${(K0*ke.width).toFixed(6)})) !important;
            max-height: calc(100% - 16px) !important;
            transform: scale(var(--vend-cs, 1)) !important;
            transform-origin: bottom center;
          }
          /* == END R19 ==================================================== */
          /* ── R3 · BLOCKER B1: the desktop stage is HEIGHT-DRIVEN ───────────
             The old note here argued the fold could not hold cabinet + rail +
             keypad and so left the stage at its native 938px. Measured on the
             preview build, that is what put the keypad OUTSIDE the fold on
             every laptop: 1440x900 overflowY 74 (keypad bottom 942 vs 900),
             1366x768 overflowY 110 (846 vs 768), 1280x800 overflowY 110 (878
             vs 800). A control the player is invited to type into cannot live
             below the fold on the three commonest desktop sizes.

             So the stage now scales to the viewport the same way portrait
             already does — the cabinet takes the height that is LEFT and
             derives its width through the 520/760 aspect. This is fit-to-
             viewport, not a redesign: VendingMachineCanvas' geometry consts
             are untouched and the machine is drawn at its own logical size.

             DESK_CHROME = 236px is MEASURED, not guessed. At each of the three
             failing folds the excess was exactly (native machine height + non-
             machine chrome) - viewport height, and solving for the chrome gave
             214.5 / 214.0 / 214.0 px; 218 took the worst of the three with ~3px
             of breath, and +18 more buys the rail's reserved vend height (see
             the .vend-rail rule below), which also hosts the slot-code line.
             Above ~980px of viewport height the min()
             already returns the native 520, so 1920x1080 and every larger
             screen render exactly as before. */
          /* R13 · the two-column shell grid that used to be declared here is
             GONE, not moved: .vend-attached .vend-shell has been a centred
             FLEX row since r5 (the console lives inside the stage), so the
             grid template was already overridden on every viewport this block
             reaches. It only survived because the band still needed the shell
             to be a grid, and the band is retired. */
          /* !important: the turntable carries an inline max-width:520 (it owns
             the aspect box), and an inline declaration outranks any selector. */
          .vend-stage .vend-turntable,
          .vend-stage .vend-plateau-track {
            max-width: var(--vend-cab) !important;
          }
          /* ...and the CONTROL column, which is the other half of B1: at
             1920x1080 the stage already fits (938 + 36 of padding) and the
             overflow (36px) came entirely from this column, which is not
             height-aware at all above the 900px breakpoint. Capping it to the
             fold with its own scroll means the page itself never scrolls on
             any desktop, while every control stays reachable — the same
             technique LAST VENDS already uses one level down. */
          .vend-controls {
            max-height: calc(100dvh - 38px);
            overflow-y: auto;
            overscroll-behavior: contain;
            scrollbar-width: thin;
          }
          /* Same reserve as portrait's B3, for the same reason: on the two
             narrow laptop folds the rail wraps its VENDING x/y + seed line and
             grows 70 -> 88px the moment a vend starts, which put the page 14px
             over the fold mid-round (1366x768 and 1280x800, measured). It is
             now a fixed box in every phase, counted in DESK_CHROME, so the
             cabinet does not resize under the player either. */
          /* R4 · FAULT (autisk blind re-verify): 88px was 4px SHORT of its own
             ready-state content — clientHeight 86 vs scrollHeight 90 — so the
             cream rail carried a permanent scrollbar gutter (17px of it on a
             classic-scrollbar desktop) beside the slot-code line, on a band
             that has nothing to scroll. The band is now given the height it
             needs rather than a scroller: 100px -> clientHeight 98 against a
             RE-MEASURED 93px of ready content (the code key stands 44px tall
             here for its touch box, and the slot-code line wraps to 30px on
             all three laptop folds — it is 15px only at 1920, which is why
             the first cut of this fix, 94px, still left 1px over on the folds
             that matter). 5px of breath on the tightest of them, and the
             worst VEND-phase content measures 92px, so the band cannot
             overflow in either phase.
             DESK_CHROME went 236 -> 250 in the same edit (the +12 of rail plus
             2 of rounding), so the cabinet pays for it exactly as B1 intended
             and the desktop fold stays at overflow 0. Re-checked against the
             other constraint that lives on this axis: at 1366x768, the
             tightest fold, the canvas is still 354.4px, over the 337px
             SLOT_PICK_MIN_CANVAS_PX floor, so the desktop keypad stays.
             overflow-y stays auto as the 20-pack guard R3 added — with the
             band now taller than its content it can no longer FIRE in ready,
             which is what the gutter was measuring. */
          .vend-rail {
            box-sizing: border-box;
            height: 100px;
            min-height: 0 !important;
            /* R14 · B1, see the portrait rule. The FULL tier had the same
               defect autisk reported as compact-only: at 1366x768, 1280x800
               and 940x800 the band grew BOTH scrollbars during a vend
               (clientHeight 83 in a 100px box, a 17px vertical gutter over the
               room art), and a 20-pack round on 1440x900 ran 16px over. */
            overflow: hidden;
            overscroll-behavior: contain;
            align-content: center;
          }
          .vend-card { padding: 11px 15px 10px !important; }
          .vend-controls { gap: 9px !important; }
          .vend-label { margin-bottom: 7px !important; padding-bottom: 5px !important; }
          .vend-id-balance { margin-top: 8px !important; padding-top: 7px !important; }
          .vend-id-legal { margin-top: 5px !important; }
          .vend-machine-caption { margin-top: 6px !important; }
          /* Newest first is the provider's order (settle prepends); the card
             just stops growing and scrolls instead. */
          .vend-history-scroll {
            max-height: 92px;
            overflow-y: auto;
            overscroll-behavior: contain;
          }
        }
        /* SHORT DESKTOPS (a 1280x800 laptop fold). The stage sizing that used
           to live here moved UP into the plain min-width:941px block in R3
           (blocker B1): it is a min() expression that no-ops on tall screens,
           so it never needed a height query, and keeping it behind one is
           exactly why 1920x1080 was left overflowing. What remains here is
           the control column's own short-fold diet. */
        /* SHORT LAPTOP FOLDS and the console's own height budget. The
           console's height IS the cabinet body's height, and the cabinet is
           height-driven, so on a 768px or 800px fold the plate is 477-507px
           tall and the eleven-element stack has to be trimmed to fit it
           without a scrollbar. What goes is what already goes on these folds
           elsewhere in the file: the odds caption (the three keys, their lamps
           and the room glow still say which machine is armed, and the odds
           live in the help panel) and a couple of pixels of rhythm. Above
           820px of viewport the caption is back. */
        @media ${Zr("(max-height: 880px)")} {
          .vend-console { gap: 3px; padding: 8px 8px 8px; }
          .vend-console .vend-disclosure-slot-desk { min-height: 14px; line-height: 14px; }
          .vend-console .vend-cta { padding-top: 8px !important; padding-bottom: 8px !important; }
          .vend-console-plate { padding: 2px 6px 2px; }
          .vend-console-key { gap: 2px; }
          .vend-console-legal { line-height: 12px; }
        }
        /* R8 · N4 tracked the AUTOMAT mark off the top fasteners below 700px of
           viewport height, because at 1024x600 the console was 124.5px wide and
           the centred mark started 3.53px from the top-left screw. That rule is
           GONE, not moved: r9 gives every landscape fold under 768px the
           two-column band, so there is no attached console below 700 for it to
           correct. Deleted rather than left dead — an unreachable media query
           is a lie about which folds the file supports. The screw clearance it
           bought is now measured in the band instead. */
        /* The SECOND rhythm tier, for the 768/780 laptop folds. Measured on the
           live console, not guessed: at 1366x768 the stack was 27px over its
           plate once the caption came back, and the four declarations below buy
           28px between them (flex gap 12, block gap 4, nameplate 2, caption
           leading 2, and the padding pair). Nothing here is a STRING — the two
           strings this round moved (the caption's long word and the console
           wordmark) hang off the one 820px threshold above and nothing else.
           Rhythm is a budget; identity is a decision; they are allowed to be
           different numbers as long as only one of them is a number a player
           can read. */
        @media ${Zr("(max-height: 800px)")} {
          .vend-console { gap: 1px; padding: 6px 8px 6px; }
          .vend-console .vend-disclosure-slot-desk { min-height: 12px; line-height: 12px; }
          .vend-console-block { gap: 1px; }
          .vend-console-plate { padding: 1px 6px 1px; }
          .vend-console .vend-machine-caption { line-height: 13px; }
        }
        /* The 768px laptop fold, and only it. Every other trim above was
           rhythm; this one drops a WORD, so it is scoped as tightly as it can
           be. The SWOOBZ wordmark is not lost with it: the cabinet's own
           marquee paints it at every viewport, two inches to the left of this
           plate, and the help panel names the game. Measured at 1366x768 after
           the trims: console content 463px in a 473px plate, so the nameplate
           still has room to be a nameplate instead of a scrollbar. */
        /* ── R7 · FINDING 3: ONE THRESHOLD ────────────────────────────────
           Before this round the identity line and the odds line left on two
           different queries (max-height 790 for the wordmark, 820 for the
           caption), so between 791 and 820 the machine had a name and no odds
           and below 791 it had neither. Both now hang off THE SHORT-FOLD
           THRESHOLD and nothing but this rule decides it:

               landscape, and 820px or less of viewport height.

           Portrait is excluded by construction — it has the height and it is
           the one layout where the caption is the only odds surface at all.
           At the threshold the caption drops ONE WORD and the console's
           wordmark drops (the cabinet's own marquee paints SWOOBZ two inches
           to the left at every viewport, and the help panel names the game),
           so what a short fold loses is a duplicate, never a fact. */
        /* display: CONTENTS, and the reason is the tier-diff gate.
           That gate measures every element's rect across the three machines and
           requires a 0.00px delta, because the skeleton is fixed and only the
           material moves. Before this round the caption had no child element,
           so the fact that its TEXT differs per machine ("1 IN 20" vs
           "1 IN 400") was invisible to it. Wrapping two words in a span made
           that text difference measurable: as inline the span reported the
           UNION of its line boxes (158.42px on TIDE vs 72.00 elsewhere — a
           wrap artefact), and as inline-block it still reported a 3.59px x
           shift, because it sits after a centred prefix whose width is
           per-machine. Any element on that line has a per-machine x; that is
           arithmetic, not a defect.
           display:contents says the true thing instead: this is a text
           RANGE, not a box. The element generates no box at all, so the gate
           reads 0.00 on all three, the words still flow inline, they are still
           in textContent (so every probe that finds this caption by its text
           keeps finding it, which a CSS content property would have broken), and
           and display:none at the threshold still removes them. */
        /* R15 · C1. UNCONDITIONAL. The removable run used to hang off the
           820px height threshold, which is what made the caption a different
           sentence on a 900px fold than on a 768px one — and, with the
           authored break, a THREE-line caption at 1440x900 (the odds half
           measures 223.2px in a 207px plate with the words in). One caption,
           one length, every fold. The words stay in textContent (display:none
           does not remove them), so the help panel and every probe that reads
           this element still read the full sentence. */
        .vend-cap-long { display: none; }
        /* The two authored halves. Block, so the rect is the caption box on
           every machine (tier-diff 0.00); nowrap, so neither half can break on
           its own separators. */
        .vend-cap-line { display: block; white-space: nowrap; }
        .vend-flexbreak { flex: 0 0 100%; height: 0; }
        /* R14 · F9 · the badge's removable run and ITS OWN threshold. 602px:
           one pixel under the 603px fold at which --vend-cab reaches the 311px
           the long form needs. Derived from the cell arithmetic in the JSX,
           never typed from a screenshot. */
        .vend-badge-long { display: contents; }
        @media (orientation: landscape) and (max-height: 602px) {
          .vend-badge-long { display: none; }
        }
        @media (orientation: landscape) and (max-height: 820px) {
          /* .vend-cap-long left this query in R15 (it is hidden everywhere
             now); the wordmark's own short-fold threshold stays. */
          .vend-console-brand { display: none; }
        }
        @media ${Zr("(max-height: 900px)")} {
          /* The control column gives back its decorative pixels so the
             WHOLE history card clears the fold, not just its first row: the
             tagline (already dropped in compact landscape for the same
             reason), one pixel of gap per card, and half the history window
             (which keeps its own scroll for the rest). Measured at 1280x800:
             card 634.5 -> 720.5, inside the 792 fold. */
          .vend-id-sub { display: none !important; }
          .vend-controls { gap: 8px !important; }
          .vend-history-scroll { max-height: 46px; }
        }
        /* ── R13 · THE COMPACT CONSOLE TIER ─────────────────────────────────
           Under CONSOLE_FULL_MIN_H the console keeps its box and its skin and
           changes its CONTENT: the identity plate, the three machine keys, the
           odds caption, the CUTSCENE key and the compliance line move out to a
           slim top strip (the portrait idiom, reused rather than reinvented),
           and what stays is the round itself — BALANCE, PACK PRICE, PACKS,
           TOTAL/MAX WIN and the VEND key with the help key beside it.

           The CHROME is the other half of the tier. FULL spends 250px outside
           the cabinet (root padding + the 100px pack rail + the slot-code
           panel and its keypad); COMPACT does not offer hand-picking, so the
           panel and keypad do not mount and the rail is a slim strip, which is
           what pays for the top strip. The cabinet is CAPPED at the size FULL
           has at its own threshold, so the pair's SIZE is continuous across
           the switch and only the CONTENT steps — without the cap a 767px fold
           would get a bigger machine than a 768px one, which is the
           non-monotonicity autisk rejected in r10. Swept 1px at a time by
           _orch-r13-parity.mjs. */
        @media ${Zs} {
          .vend-root {
            padding-top: 8px !important;
            padding-bottom: 8px !important;
            --vend-cab: min(
              ${q1.toFixed(3)}px,
              calc((100dvh - ${P0}px) * ${oa.toFixed(6)}),
              calc((100vw - ${mi}px) / ${Fr.toFixed(6)})
            );
          }
          /* The top strip is a FULL-WIDTH first line of the centred pair row,
             not a column beside it: the shell is a flex row in the attached
             layout, so the strip claims the whole line and the pair centres on
             the next one. */
          /* R14 · F6. align-content, and it is load-bearing. A wrapped flex
             container defaults to align-content:stretch, so the shell was
             DISTRIBUTING its spare cross-space over its lines — and the
             explicit line-break element added a third (zero-height) line for it
             to distribute into, which pushed the stage 40px down and put the
             cabinet's bottom 14px past the fold on 1024x600 (docY 14, measured;
             the r13 build was 0). Centring the line BLOCK (rather than stretching the lines apart) makes the
             layout's height exactly its content's height, which is the only
             form CHROME_COMPACT_PX can be calibrated against.
             row-gap is the other half, and it was the bigger one: .vend-shell
             declares gap:24px for its ORIGINAL two-column grid, and a gap
             set on a grid keeps applying when the same element is switched to
             a wrapped flex row — so every flex LINE cost 24px that no chrome
             constant knew about. The explicit break element made that two
             lines instead of one and the second 24px was what pushed the
             cabinet off the 600px fold. The strip carries its own 6px skirt,
             so the gap is not replaced, it is removed. */
          .vend-attached .vend-shell { flex-wrap: wrap; align-content: center; row-gap: 0; }
          /* ── R15 · N2 · THE COIN SLOT IS FULL-TIER HARDWARE ───────────────
             Arithmetic, at the tier that cannot carry it. The compact console
             is 139px of inner plate; the BALANCE row spends 31.7 of that on the
             USDC unit and 5 on its gap, so the well is 102.1px, and the readout
             at its widest is 80.4px of digits + 16 of padding + 3 of border =
             99.4. There is no room for a 15px slot and its 8px of air: with
             them the content measured 122.4px in a 102.1px well, i.e. the slot
             painted 1.33px OUTSIDE its own plate and 3.67px from the word USDC
             — under the same 4px floor this fix exists to hold. The detail
             leaves on the tier that cannot seat it (as the nameplate, the three
             keys, the caption and the legal line already do) and stays on FULL
             and on the portrait strip, where it is measured at 8px of air on
             both sides. The well keeps its 8px padding, so BALANCE is still
             spaced exactly like TOTAL and MAX WIN. */
          .vend-console .vend-coinslot { display: none; }
          /* ── R16 · item 3 · THE TIGHTEST PLATE IN THE GAME ────────────────
             139px of inner console at 1024x600, and the two readouts have to
             hold 6 and 9 monospace digits at 12px inside their rims. With the
             4px gap that is 135px to spend and the worst case needs
             ${or(tl,Aa)} +
             ${or(qo,Aa)}px of column, so
             the WELL's padding gives way here — the last lever before the
             type, which the spec floors at 12px, or the label, which is what
             tells a first-time player what the number IS. The rim is
             untouched: it is the thing that makes the readout read as inset
             (F7), and it is what "digits inside the rim" is measured against. */
          .vend-console .vend-console-tot .vend-ledwell {
            padding: 2px ${Aa}px;
          }
          .vend-console .vend-console-totals > .vend-console-tot:first-child {
            flex: 1 1 ${or(tl,Aa)}px;
          }
          .vend-console .vend-console-totals > .vend-console-tot:last-child {
            flex: 1 1 ${or(qo,Aa)}px;
          }
          .vend-topstrip-land::after {
            content: '';
            position: absolute;
            inset: 0;
            border-radius: inherit;
            z-index: 3;
            pointer-events: none;
            background: rgba(${ld}, var(--vend-reveal-dim, 0));
          }
          /* ── R14 · F6 · THE STRIP BELONGS TO THE MACHINE ─────────────────
             Both autisk and jesse read it as a browser toolbar, and the r13
             build gave them every reason to: a cream bar spanning the whole
             1008px viewport, floating on a drop shadow, over a pair that is
             425px wide. Two things made it read that way and both are gone —
             the WIDTH (it is the pair's width now, centred on the pair, so it
             is the cabinet's own header rail rather than a band across the
             room) and the SHADOW (a plate bolted to a chassis does not cast a
             viewport-wide shadow onto the wall; it gets the skirt-and-seat
             shadow every other plate on this machine has).
             The FORM is the portrait band's, not a second idiom: the same
             grid, the same corner fasteners painted into the background, the
             same ink line, the same 0 0 12px 12px radius hanging off the top
             edge. The only reason r13 overrode it to a flex row was to fit a
             compliance line that has since moved to the rail (F9).

             WHY THE LEGAL LINE HAD TO LEAVE. Arithmetic, at the tightest fold.
             Pair width at 1024x600 is 425px. The strip's content measured
             AUTOMAT 85 + badge 120 + legal 340 + CUTSCENE 110 + help 44 + gaps
             = ~720px. There is no type size at or above the 11px floor that
             puts 720px of content into 425px, so something had to go, and the
             one item with another home under the machine is the compliance
             line — which is now the READY/SETTLED content of the status band,
             i.e. still on screen, still in every phase, 11px, and no longer
             competing with the machine's name for the same row. */
          .vend-topstrip-land {
            flex: 0 0 100%;
            max-width: calc(var(--vend-cab) * ${Fr.toFixed(6)});
            /* R16 · item 11. The rail's own box sat 6px above the cabinet BOX,
               and the cabinet's painted chassis starts about 10px inside that
               box (the canvas' own top margin), so the seam a player actually
               sees was ~16px of room between two pieces of the same machine —
               against the 10px seam where the console is bolted to the
               cabinet's flank. The box gap goes to 0, which puts the painted
               gap on the same order as the seam it has to match. The strip's
               own skirt (the 2px ink line + the seat shadow) is what keeps the
               two plates from touching. */
            margin: -8px auto 0;
            min-height: 44px;
            padding: 0 10px 2px;
            border-radius: 0 0 12px 12px;
            border-top: none;
            box-shadow:
              inset 0 -2px 0 rgba(255,255,255,0.55),
              inset 0 2px 3px var(--sk-shade),
              0 2px 0 var(--sk-deep);
          }
          .vend-topstrip-land .vend-topstrip-mark { font-size: 14px; }
          .vend-topstrip-land .vend-tierbadge {
            grid-column: 1;
            grid-row: 2;
            /* 0.06em put HARD's long form at 283px against a 284px cell. A
               1px margin is not a margin; 0.02em leaves 18. */
            letter-spacing: 0.02em;
          }
          .vend-topstrip-land .vend-topstrip-cut { grid-column: 3; grid-row: 1 / span 2; display: flex; }
          .vend-topstrip-land > .vend-hwkey { grid-column: 4; grid-row: 1 / span 2; }
          .vend-topstrip-land .vend-topstrip-cut > button {
            font-size: 12px !important;
            padding: 0 10px !important;
          }
          /* THE COMPLIANCE LINE'S NEW HOME. The band under the machine already
             is the machine's status surface (it carries the vend count and the
             seed commitment); in READY and SETTLED it was empty on this tier,
             so the line costs the layout exactly nothing and gains a full row
             to itself instead of an ellipsis. */
          .vend-rail .vend-raillegal {
            flex: 0 0 100%;
            display: flex;
            flex-direction: column;
            align-items: center;
            font-family: "Geist Mono", ui-monospace, monospace;
            font-size: 11px;
            line-height: 13px;
            letter-spacing: 0.03em;
            color: #b7c1d0;
            text-align: center;
          }
          /* The rail is a strip here, not a 100px band: it is the only other
             thing in the chrome budget and the pack chips are 28px tall.
             R14 · B1: and it is a BAND, not a scroller — overflow:hidden, two
             declared rows, and every row's height a constant. The arithmetic
             it has to hold, at the 4px padding it already had: 40px of inner,
             a 17px chip row, the rail's own 8px gap and a 13px status line =
             38px, so the box has 2px of slack in the worst phase instead of
             29px of overflow. Nothing here buys its fit from CHROME_COMPACT_PX
             — moving that constant would move the cabinet size AND the rotate
             threshold, and a scrollbar is not worth re-deriving the tier for. */
          .vend-rail {
            height: 42px !important;
            min-height: 0 !important;
            padding: 3px 8px !important;
            gap: 3px !important;
            overflow: hidden !important;
          }
          /* The compact chip is the same object with its second line folded
             away: the multiplier has a home on the receipt and the chip's job
             in a 17px row is to say A PACK LANDED, in its own colour. */
          .vend-chipstrip { gap: 6px; }
          .vend-chipstrip .vend-chip {
            font-size: 11px !important;
            line-height: 13px !important;
            padding: 0 6px !important;
            min-width: 46px !important;
            border-radius: 7px !important;
          }
          .vend-chipstrip .vend-chip-mult { display: none; }
          /* ONE status line. The seed hash is the only elastic run on it, so
             it is the only thing that may ellipsis; both label groups either
             side of it are nowrap, so a break can never land on a "·", and the
             tail ("REVEALED ON THE RECEIPT") leaves rather than truncates —
             the receipt says it again, in full, where it matters. */
          .vend-railstatus {
            display: flex;
            flex-wrap: nowrap;
            align-items: baseline;
            justify-content: center;
            font-size: 11px;
            line-height: 13px;
          }
          .vend-railstatus .vend-seedline {
            display: inline;
            min-width: 0;
            margin-top: 0;
            /* The two facts on this row are separated by SPACE, not by a
               glyph: the count and the seed commitment are stacked on two
               lines at the FULL tier, so there is no separator in the string
               to inherit, and inventing one here would put a new literal on
               the machine for one tier only. 14px is the same "separator as
               spacing" the settled summary uses. */
            margin-left: 14px;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
          }
          .vend-railstatus .vend-seedtail { display: none; }
          /* The console's own rhythm. The compact stack is shorter than the
             plate it is drawn on, so it SPREADS instead of stacking at the top
             and leaving a bare cream field under the VEND key: the panel reads
             as laid out rather than as a full one with its bottom half torn
             off. Deterministic — every child here has a fixed height, so the
             skeleton is still pixel-fixed within the tier. */
          .vend-console {
            justify-content: space-between;
            gap: 3px !important;
            padding: 6px 9px 6px !important;
          }
          /* RHYTHM, budgeted. The two-row stepper and the two-line VEND key
             each buy a hard guarantee (a 44px value box, an unclipped primary
             label) and each cost height; this is where that height comes from
             — leading and gaps, never a control's size and never a string. */
          .vend-console .vend-console-label { font-size: 11px; line-height: 12px; }
          .vend-console .vend-console-bal { gap: 1px; }
          .vend-console .vend-console-block { gap: 2px; }
          .vend-console .vend-console-tot > span:first-child { line-height: 12px; }
          /* THE TWO-ROW STEPPER. The value takes the plate's full inner width
             on its own row at its own 44px height, the two keys share the row
             under it. Nothing gets smaller — r5's rejection of a two-row form
             was a rejection of a 30px value box, not of the arrangement — and
             the console's width floor drops from 44 + 6 + value + 6 + 44 to
             44 + 6 + 44, which is what keeps a 1024x600 laptop attached. */
          .vend-console .vend-console-block .vend-stepper-row {
            flex-wrap: wrap;
            gap: 4px !important;
          }
          .vend-console .vend-console-block .vend-stepper-row > select,
          .vend-console .vend-console-block .vend-stepper-row > input {
            /* !important on the flex pair: the select carries an inline
               'flex: 1 1 0%' (it is the shared stepper atom), and an inline
               declaration outranks any selector — the same trap the turntable's
               inline max-width set in r3. */
            order: -1;
            flex: 0 0 100% !important;
            width: 100% !important;
            height: 44px !important;
            min-height: 44px !important;
            min-width: 0 !important;
            font-size: 14px !important;
            text-align: center;
            text-align-last: center;
          }
          .vend-console .vend-console-block .vend-stepper-row > button {
            flex: 1 1 0;
            min-width: 44px;
          }
          /* THE VEND KEY TAKES THE WHOLE PLATE, AND IT IS TWO LINES.
             The spec's compact stack ends "VEND · ?" on one row. It was built
             that way and MEASURED: at the smallest console the rotate gate
             still allows, the plate's inner width is 143px, a 44px help key
             and its gap take 50 of them, and the CTA's own label
             ("VEND 3 PACKS · ") needs 118px at 12px type — so the primary
             action was clipped to "3 PACKS · 3" on 1024x600 AND 1366x760. Two
             things could give: the 44px floor (not allowed) or the row. So the
             help key moves up to the top strip beside CUTSCENE — the same
             strip that already took the identity, the badge and the compliance
             line — and VEND gets the full plate, with its label over its
             amount. The button's rendered TEXT is unchanged, so every gate
             that asserts the literal "VEND n PACKS · 0.00" still passes.
             Reported as a deviation from SPEC-INKHW E2, not hidden. */
          .vend-console .vend-cta {
            flex-direction: column;
            gap: 1px !important;
            /* R14 · B2 + F1. 13px/0.06em put "VEND 20 PACKS · " at 172px
               natural in a 137px key on 1024x600 (and 163px at three packs),
               so the label wrapped and left the separator hanging alone on
               line one; the vending label ("SKIP · SHOW ALL PACKS", 180.2px)
               had no wrap to fall back on inside an overflow:hidden button and
               was rendered as "CP · SHOW ALL PAC". 12px is the smallest step
               that clears both with the tracking eased to 0.02em, and it is
               still a full pixel over the 11px floor. Measured per fold in
               _orch-r14-C-cta.mjs, in READY and in VENDING. */
            font-size: 12px !important;
            letter-spacing: 0.02em !important;
            padding: 6px 4px !important;
          }
          /* The label is a COLUMN here, so "SKIP" and "SHOW ALL PACKS" are two
             lines by construction rather than by whatever the box has left,
             and the separator between them is taken out of the paint without
             being taken out of textContent (the gates read that literal). */
          .vend-console .vend-cta .vend-cta-label {
            display: flex;
            flex-direction: column;
            align-items: center;
            line-height: 14px;
          }
          .vend-console .vend-cta .vend-cta-sep {
            position: absolute;
            width: 1px;
            height: 1px;
            margin: -1px;
            padding: 0;
            border: 0;
            overflow: hidden;
            clip-path: inset(50%);
            white-space: nowrap;
          }
          .vend-console .vend-cta .vend-ledwell { font-size: calc(14px * var(--vend-fit, 1)) !important; }
          /* The corner fasteners are at 6px and the plate's padding is 9px, so
             the top-left screw crossed the BALANCE legend ("(o)ALANCE" in the
             first frame). The label is inset off the screws; the well below it
             keeps the full width, because that is where the money is. */
          .vend-console .vend-console-ballabel { padding: 0 12px; }
          .vend-console .vend-disclosure-slot-desk {
            min-height: 14px;
            line-height: 14px;
            padding: 0 12px;
          }
        }
        /* ── R13 · THE ROTATE GATE (SPEC-INKHW E3) ──────────────────────────
           Under ROTATE_MIN_H the pair cannot be drawn attached at the 44px
           floor at all — the console's own stepper row needs
           ${M0}px of inner width and the pair's proportions
           put that at a cabinet of ${D0.toFixed(1)}px, which this
           fold's height cannot buy. Tim's ruling leaves exactly one fallback
           and it is not loose cards: ask for portrait. The gate is a full
           surface, not a toast — the game underneath is not rendered, so there
           is no half-legible machine behind it for a player to try to press.
           mobile-portrait-ui: one message, the device's own idiom (a rotating
           phone glyph), nothing to dismiss, and it disappears by itself the
           moment the orientation changes, because the media query is the only
           thing holding it. */
        /* The gate's own rules live with the gate's own JSX (it does not render
           .vend-root, so a rule in THIS sheet would never reach it). */
        /* ── R14 · THE PACK RAIL IS A STATUS BAND ────────────────────────
           It stopped being a scroller. A fixed-height box with overflow:auto
           is a scrollbar waiting for content, and it got it: 29px over on
           every COMPACT fold at three packs and 16px over on FULL once a
           20-pack round passed its eighth chip, both painting a 17px native
           gutter over the room art (headed; headless paints none, r12 law).
           Two structural answers, one per axis.
           HORIZONTAL — the chips are a CONVEYOR: one nowrap row, right
           aligned, masked at its left edge. The newest chip is always whole,
           older ones slide under the fade, and nothing wraps, so the row's
           height is a constant instead of a function of packCount.
           VERTICAL — the band declares its rows: chips, then status. FULL has
           room for the fairness claim on its own line; COMPACT does not, so
           there the status is one line and the seed HASH is the one elastic
           thing on it. */
        .vend-chipstrip {
          flex: 0 0 100%;
          display: flex;
          flex-wrap: nowrap;
          justify-content: flex-end;
          align-items: center;
          gap: 8px;
          min-width: 0;
          overflow: hidden;
          /* R17 nit. The right edge is where the NEWEST chip lands, so it is a
             hard edge by design - but the band's own rounded corner cut up to
             1.5px off it. A 6px fade is short enough that the chip that just
             arrived is still read as whole and long enough that its border does
             not end on a corner radius. */
          -webkit-mask-image: linear-gradient(90deg, transparent 0, #000 ${Lu}px, #000 calc(100% - ${Ou}px), transparent 100%);
          mask-image: linear-gradient(90deg, transparent 0, #000 ${Lu}px, #000 calc(100% - ${Ou}px), transparent 100%);
        }
        .vend-railstatus {
          flex: 0 0 100%;
          min-width: 0;
          font-family: ${b.mono};
          font-size: 12px;
          line-height: 14px;
          /* R14: the band's legend, at the ink the dark disclosure plaque
             already uses — 9:1 on the band's own field, measured on the
             element crop, not derived from a computed backgroundColor that a
             translucent plate makes a lie. */
          color: #b7c1d0;
          text-align: center;
        }
        /* ── R16 · item 2 · THE SEED SENTENCE ENDS WHERE IT MEANS TO ──────
           Every run on this line is nowrap and there is no whitespace text
           node between the three spans, so the line had NO break opportunity
           at all: at 1366x768 it ran 27px past a rail that clips, and the
           claim read "... REVEALED ON THE REC". r14 solved this on the COMPACT
           tier by dropping the tail and letting the hash ellipsis; the rule
           was never given to the tier that actually overflowed, because the
           r14 gate measured FULL at three packs on one fold.
           It is a flex row now, at every width, and the two runs that MAY give
           way say so with their shrink factors: the HASH first (it is a
           prefix of a value the receipt reveals in full, so a shorter prefix
           costs the reader nothing), and only if that is not enough does the
           tail phrase ellipsis — deliberately, with a mark, never mid-glyph.
           The label group in front never shrinks: "SEED COMMITTED" is the
           claim itself. Measured, not scoped to a breakpoint, so portrait —
           which overflowed by 155px at 360x740 and had never been looked at —
           is covered by the same three declarations. */
        .vend-seedline {
          display: flex;
          justify-content: center;
          align-items: baseline;
          min-width: 0;
          font-size: 11px;
          line-height: 13px;
          margin-top: 3px;
          letter-spacing: 0.02em;
        }
        /* The one lever F2 needs everywhere: a label group that owns its own
           separator and can never be broken across it. */
        .vend-nb { white-space: nowrap; }
        /* R17 nit. The authored strings carry their own spaces around the
           separator ("SEED COMMITTED · " and " · REVEALED ON THE RECEIPT"), but
           a space at the START or END of a flex item collapses to nothing - so
           the line painted "SEED COMMITTED ·1aee…" on the left and had no air
           on the right either. white-space:pre preserves exactly the spaces in
           the string (nothing is added, textContent is untouched) and keeps the
           run unbreakable, which is what .vend-nb was for. */
        .vend-seedline > .vend-nb:first-child { flex: 0 0 auto; white-space: pre; }
        .vend-seedline > .vend-seedtail { white-space: pre; }
        .vend-seedhash {
          white-space: nowrap;
          /* The hash gives way FIRST and gives way HARD. Flex distributes
             shrink by factor x base size, so the first cut of this rule (a
             factor of 4 against a 110px hash and a 177px tail) let the tail
             absorb 29% of the deficit and the sentence painted "REVEALED ON
             THE RECEI…" at 1366x768 - a deliberate end, but the wrong run
             ending. At 40 the hash is exhausted before the tail loses a
             character, and the tail only truncates on a rail too narrow to
             hold the claim at all (portrait). Floored at 5ch so the prefix
             never disappears entirely: a hash you cannot see is not a
             commitment a player can check against the receipt.
             400, not 40: flex resolves shrink in ONE proportional pass, so at
             40 the tail still gave up 1.3px at 412x915 - and 1.3px of a
             monospace run is a whole character replaced by an ellipsis. At 400
             the tail's share is 0.14px, i.e. nothing, until the hash hits its
             5ch floor and freezes; only then does the tail start to give, and
             that is exactly the cascade this line wants. */
          flex: 0 400 auto;
          min-width: 5ch;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        /* RIGID. Not because it could never be shrunk, but because shrinking
           it by a SUB-PIXEL still costs a whole character: the tail's content
           is 170.5px, flex handed it 170.4, clientWidth floors to 170 and
           scrollWidth ceils to 171, and Chrome answers a 1px overflow with an
           ellipsis - the paint read "REVEALED ON THE RECEIP…" while every
           number in the gate said the run was whole. So the tail never gives
           and the hash gives everything: the narrowest rail that shows a tail
           is 372.4px (1366x768) against 287px of fixed runs, which leaves the
           hash 85px, well over its 5ch floor. Portrait, where the arithmetic
           genuinely does not close, drops the tail exactly as the compact
           console already does. The overflow pair stays as the belt. */
        .vend-seedline > .vend-seedtail {
          flex: 0 0 auto;
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        /* The CTA's label, split so the line break has somewhere legal to go.
           Inline by default: FULL renders the same glyphs in the same places
           it always did. */
        .vend-cta-phrase { white-space: nowrap; }
        /* R14 · F2. The settled summary is a LIST of whole facts, spaced, not
           a sentence with punctuation that can land on a line edge. */
        .vend-settled-meta {
          display: flex;
          flex-wrap: wrap;
          justify-content: center;
          align-items: baseline;
          column-gap: 12px;
          row-gap: 2px;
        }
        /* R14 · R1. The reveal ribbon's own ground. */
        .rip-ribbon-plate {
          display: inline-block;
          padding: 6px 18px 8px;
          border-radius: 14px;
          background: linear-gradient(180deg, rgba(6,8,12,0.88) 0%, rgba(6,8,12,0.95) 100%);
          border: 1px solid rgba(13,15,21,0.75);
          box-shadow: inset 0 1px 0 rgba(255,255,255,0.06), 0 8px 22px rgba(0,0,0,0.55);
        }
        /* A separator that is IN the string and OUT of the paint. Used where a
           line break is authored rather than discovered, so the two halves can
           be nowrap and nothing is left dangling at the seam. */
        .vend-sep-vh {
          position: absolute;
          width: 1px;
          height: 1px;
          margin: -1px;
          padding: 0;
          border: 0;
          overflow: hidden;
          clip-path: inset(50%);
          white-space: nowrap;
        }
        .vend-topstrip-legal {
          font-family: "Geist Mono", ui-monospace, monospace;
          font-size: 11px;
          letter-spacing: 0.04em;
          line-height: 13px;
          color: var(--sk-ink-soft);
          white-space: nowrap;
        }
        .vend-stage { perspective: 1300px; }
        .rip-pack-in { animation: ripPackIn 550ms cubic-bezier(0.2, 1.2, 0.3, 1) both; }
        @keyframes ripPackIn {
          0% { transform: translateY(190px) scale(0.72); opacity: 0; }
          100% { transform: translateY(0) scale(1); opacity: 1; }
        }
        .rip-rays { animation: ripRays 2600ms linear 2 both; }
        @keyframes ripRays { to { transform: rotate(360deg); } }
        .rip-shimmer { animation: ripShimmer 1400ms ease-in-out infinite; }
        @keyframes ripShimmer {
          0% { background-position: 120% 0; }
          100% { background-position: -60% 0; }
        }
        .rip-lip-tear { animation: ripLip ${gi}ms cubic-bezier(0.3, 0.2, 0.4, 1) both; }
        /* fb-d item 6. The lip used to hold opacity:1 until the very last
           keyframe while travelling +178px right and -224px up. That travel is
           a FIXED pixel distance but the rip layer SCALES: on a 360px phone the
           layer is 275.7px wide and the pack leaves only ~46px of room beside
           it, so the lip was still fully opaque when it crossed the layer's
           overflow clip and got cut to a dead-straight vertical line in mid
           air (measured: 7.2px past the right edge pre-fix, and still opaque
           58px past it at the 74% keyframe).
           The peel is unchanged in shape, direction and DURATION (RIP_TEAR_MS
           is untouched, RG-C5); the flight is shortened and, more importantly,
           the lip is nearly gone by the time it reaches any edge — so it exits
           by fading, never by being razored. It is still a peel and a flight,
           not a vanish: it holds full opacity through the whole tear-and-snap
           and only gives up on the way out. */
        @keyframes ripLip {
          0%   { transform: translate(0, 0) rotate(0deg); opacity: 1; }
          20%  { transform: translate(-5px, -7px) rotate(-8deg); opacity: 1; }
          34%  { transform: translate(3px, -13px) rotate(5deg); opacity: 1; }
          46%  { transform: translate(20px, -33px) rotate(16deg); opacity: 1; }
          62%  { transform: translate(48px, -66px) rotate(27deg); opacity: 0.82; }
          78%  { transform: translate(78px, -104px) rotate(40deg); opacity: 0.34; }
          90%  { transform: translate(102px, -136px) rotate(49deg); opacity: 0.06; }
          100% { transform: translate(120px, -160px) rotate(56deg); opacity: 0; }
        }
        .rip-body-shake { animation: ripBodyShake ${gi}ms ease-in-out both; }
        @keyframes ripBodyShake {
          0% { transform: rotate(0deg); }
          18% { transform: translate(2px, 1px) rotate(1.6deg); }
          32% { transform: translate(-3px, 2px) rotate(-2deg); }
          44% { transform: translate(2px, 0) rotate(1.2deg); }
          58% { transform: translate(-1px, 1px) rotate(-0.6deg); }
          100% { transform: translate(0, 0) rotate(0deg); }
        }
        /* ── F4 beats. Every duration below is a module const interpolated in
           from the RIP_* block, so the choreography has exactly one tuning
           surface and no per-outcome branch can reach it (RG-C5). ────────── */
        /* Anticipation: the pack compresses and settles low, loading the tear. */
        .rip-hold { animation: ripHold ${pd}ms cubic-bezier(0.4, 0, 0.5, 1) both; }
        @keyframes ripHold {
          0%   { transform: translateY(0) scale(1); }
          55%  { transform: translateY(3px) scale(0.978); }
          100% { transform: translateY(6px) scale(0.955); }
        }
        /* ...while a neutral ring closes in on it. */
        .rip-anticipate { animation: ripAnticipate ${pd}ms cubic-bezier(0.35, 0, 0.3, 1) both; }
        @keyframes ripAnticipate {
          0%   { transform: scale(1.55); opacity: 0; }
          25%  { opacity: 0.55; }
          100% { transform: scale(0.83); opacity: 1; }
        }
        /* Per-card micro hit-stop: the card lands oversized, HOLDS (the flat
           45-78% plateau is the stop), then settles. Fires for every paying
           card at exactly this size for exactly this long. */
        .rip-hit { animation: ripHit ${Vw}ms cubic-bezier(0.3, 0.9, 0.35, 1) both; }
        @keyframes ripHit {
          0%   { transform: scale(1); }
          14%  { transform: scale(1.075); }
          45%  { transform: scale(1.075); }
          78%  { transform: scale(1.075); }
          100% { transform: scale(1); }
        }
        /* Dud deflate: the empty card puffs a hair, then sags and gives up. */
        .rip-deflate { animation: ripDeflate ${Gw}ms cubic-bezier(0.35, 0, 0.4, 1) both; }
        @keyframes ripDeflate {
          0%   { transform: scale(1.02) translateY(0); opacity: 1; }
          22%  { transform: scale(1.02) translateY(0); opacity: 1; }
          64%  { transform: scale(0.935) translateY(6px); opacity: 0.82; }
          100% { transform: scale(0.965) translateY(3px); opacity: 0.9; }
        }
        /* Gold one-shot freeze-frame: the grid snaps up and HOLDS (the 12-72%
           plateau is the held frame), then releases. */
        .rip-freeze-hold { animation: ripFreezeHold ${Ui}ms cubic-bezier(0.2, 0.9, 0.3, 1) both; }
        @keyframes ripFreezeHold {
          0%   { transform: scale(1); }
          12%  { transform: scale(1.032); }
          72%  { transform: scale(1.032); }
          100% { transform: scale(1); }
        }
        .rip-goldfreeze { animation: ripGoldFreeze ${Ui}ms ease-out both; }
        @keyframes ripGoldFreeze {
          0%   { opacity: 0; }
          10%  { opacity: 1; }
          70%  { opacity: 1; }
          100% { opacity: 0; }
        }
        @media (prefers-reduced-motion: reduce) {
          .rip-hold, .rip-anticipate, .rip-hit, .rip-deflate,
          .rip-freeze-hold, .rip-goldfreeze { animation: none !important; }
        }
        .rip-seam { animation: ripSeam ${gi}ms ease-out both; }
        @keyframes ripSeam {
          0% { transform: scaleX(0); opacity: 0; }
          14% { opacity: 1; }
          48% { transform: scaleX(1); opacity: 1; }
          100% { transform: scaleX(1); opacity: 0.2; }
        }
        .vend-turntable { position: relative; transform-style: preserve-3d; }
        .vend-carousel-item {
          position: absolute; inset: 0;
          transition: transform 700ms cubic-bezier(0.35, 0.9, 0.3, 1), filter 500ms ease, opacity 500ms ease;
          will-change: transform;
        }
        .vend-carousel-item.is-back { filter: brightness(0.45) saturate(0.8); opacity: 0.85; pointer-events: none; }
        @media (prefers-reduced-motion: reduce) {
          .vend-carousel-item { transition: none; }
        }
        /* Explicit keyboard focus ring — a light neutral outline that clears
           ≥3:1 on all three (dark) tier backgrounds, so a future CSS reset can
           never silently strip the fragile browser-default ring (a11y-QA). */
        button:focus-visible, select:focus-visible, [role="button"]:focus-visible, a:focus-visible {
          outline: 2px solid #e8ecf1;
          outline-offset: 2px;
        }
        /* ── R3 · FONT CENSUS: 0 non-Geist ────────────────────────────────
           Two leaks, both invisible to a source grep and both caught only by
           reading the COMPUTED font off the live DOM (autisk M2 + the brand
           slop gate's Probe 11):
           · the 20 glass hit-cells are <button>s, and a button does NOT
             inherit font-family — it falls back to the UA default (Arial).
             They carry the slot CODES (A1..D5), which is the one place on the
             machine where the mono face is load-bearing, so they were the
             worst possible element to lose it on. They are owned by
             VendingMachineCanvas; the face is set from here because that file
             is not in this round's blast radius and a stylesheet rule is the
             smaller change either way.
           · <html> itself was never given a face, so the document root
             computed as Times New Roman. Nothing of ours renders text there,
             but it is a real non-Geist element in the census and it is one
             declaration to close. Descendants that set their own font are
             untouched by an inherited default. */
        html { font-family: ${b.sans}; }
        /* ── R3 · M7 WIDOWS ────────────────────────────────────────────────
           Both cream cards dropped a single trailing word onto its own line.
           The gate literals are read verbatim by other probes, so the STRINGS
           are untouched (RTP 96.50% ... SET LIMITS and VEND n PACKS · 0.00
           are byte-identical); only the line-breaking changes. text-wrap:pretty is
           declared first as the fallback for engines that ship it without
           text-wrap:balance — a later valid declaration wins, an unsupported one is
           dropped, so this is one property with two levels of support and no
           feature query. */
        .vend-balance { text-wrap: pretty; text-wrap: balance; }
        /* ── R3 · jesse red NO 4: the slot-code line ───────────────────────
           Ink on the panel it sits in, >=12px (F7), and lower-case on purpose:
           every other string on this console is a stamped legend in caps, and
           this one is the machine talking to the player rather than labelling
           itself. */
        .vend-codehint {
          display: block;
          width: 100%;
          text-align: center;
          font-family: ${b.mono};
          font-size: 12px;
          letter-spacing: 0.02em;
          line-height: 15px;
          color: ${b.dimLift};
        }
        .vend-codepanel .vend-codehint { color: var(--sk-ink-soft); margin-top: 6px; }
        /* ── R3 · jesse NO 8: a select must not read like a readout ────────
           The price and pack-count selects wore the SAME dark LED well as the
           BALANCE and TOTAL displays, so the two pressable numbers on the
           console were styled as the two numbers you cannot press — Tim's law
           1 ("duidelijkheid waar je op drukt") inverted. They keep the well
           (they are money digits, and the amber-LED-in-a-recess rule holds)
           and gain the two things a readout will never have: a drawn chevron
           in the key's own cream, on a raised cream tab, and a real pressed
           state that sinks the well. */
        /* ── R18 · THE TYPED PRICE BOX ────────────────────────────────────
           Same LED well, same box, no list mark. Everything here is either an
           input-only reset (a UA text field arrives with its own appearance and
           its own webkit spin buttons) or the two things a text field has that
           a select does not: a caret and a selection colour, both taken from
           the well's own amber so the box reads as ONE material while it is
           being edited. The sizing is NOT here — it is in the tier rules above,
           shared with the select, which is what keeps the two stepper rows the
           same width in all three tiers. */
        .vend-priceinput {
          -webkit-appearance: none;
          appearance: none;
          /* MEASURED, not assumed. A <select> is a replaced widget and Chrome
             gives it 'box-sizing: border-box'; a text <input> gets the CSS
             initial 'content-box', so the shared inline atom's min-height 44
             plus 1.5px of border per side rendered the price box 46px tall
             against the packs box's 44 (54 vs 52 in portrait) — the two halves
             of the same stepper, two pixels apart. Nothing else in this file
             resets it globally, so it is reset here. */
          box-sizing: border-box;
          background: linear-gradient(180deg, #090b0e 0%, ${b.well} 100%);
          caret-color: ${b.amber};
        }
        .vend-priceinput::selection { background: ${b.amberGlow}; color: ${b.amber}; }
        .vend-priceinput::-webkit-outer-spin-button,
        .vend-priceinput::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
        /* Focus is a LIT WELL, not a browser ring: the machine's own amber at
           the strength the marquee uses, so the state belongs to this cabinet.
           It is drawn as a SHADOW outside the box, so taking focus moves
           nothing — the r7 law about controls under a thumb applies to a
           caret too. */
        /* !important, and not by preference: the box wears the shared stepper
           atom, which carries its resting shadow as an INLINE style, and an
           inline declaration outranks any selector — the trap this file has
           logged twice (the turntable's max-width in r3, the two-row stepper's
           flex in r13). Without it the focus ring is DECLARED and never
           painted, which on a text field means a keyboard user has no idea
           where they are. Caught on the render, not in review. */
        .vend-priceinput:focus {
          outline: none;
          box-shadow:
            inset 0 2px 5px rgba(0,0,0,0.75),
            inset 0 0 0 1px var(--sk-well-rim),
            inset 0 0 10px ${b.amberGlow},
            0 0 0 2px ${b.amber},
            0 0 12px ${b.amberGlow} !important;
        }
        .vend-priceinput:disabled { cursor: default; }
        .vend-select {
          -webkit-appearance: none;
          appearance: none;
          background-image:
            url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='11' height='7' viewBox='0 0 11 7'><path d='M1 1l4.5 4.5L10 1' fill='none' stroke='%23F6F1E2' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'/></svg>"),
            linear-gradient(180deg, var(--sk-hi) 0%, var(--sk-lo) 100%),
            linear-gradient(180deg, #090b0e 0%, ${b.well} 100%);
          background-repeat: no-repeat, no-repeat, no-repeat;
          background-position: right 8px center, right 2px center, center;
          background-size: 11px 7px, 21px calc(100% - 6px), 100% 100%;
          padding-right: 28px !important;
          transition: box-shadow 60ms linear, transform 60ms linear;
        }
        .vend-select:active:not(:disabled) {
          transform: translateY(1px);
          box-shadow:
            inset 0 4px 7px rgba(0,0,0,0.9),
            inset 0 -1px 0 rgba(255,255,255,0.05),
            0 0 0 1px var(--sk-deep);
        }
        .vend-select:disabled { background-image: none, none, linear-gradient(180deg, #090b0e 0%, ${b.well} 100%); }
        @media (prefers-reduced-motion: reduce) {
          .vend-select { transition: none; }
        }
        .vend-slot-cell { font-family: ${b.mono}; }
        /* R11 — the punch-code tags (A1..D5) were the last sub-11px string
           on the machine; r8 set 11px as the floor for every small always-on
           legend and r10 lifted the eyebrow and the tier badge to it. The size
           is an INLINE style on the canvas overlay (that file is not this
           round's to edit), so it is raised from here, where the overlay's
           other type already lives. Measured: the tag is an absolutely
           positioned label in the corner of its cell, so nothing about the
           44px hit target moves with it. */
        .vend-slot-tag { font-size: 11px !important; }
        /* Secondary turntable arrows sit in the neutral register (no cyan);
           keyboard/hover only lifts them subtly, never cyan-active (brand-QA). */
        .vend-arrow:hover:not(:disabled), .vend-arrow:focus-visible {
          color: #cfd5df;
          border-color: rgba(122, 134, 152, 0.5);
        }
      `}),c.jsxs("div",{className:"vend-shell",children:[re&&_&&c.jsxs("div",{className:"vend-topstrip vend-topstrip-land",style:{"--vend-reveal-dim":String(fc)},children:[c.jsx("span",{className:"vend-topstrip-mark",children:"AUTOMAT"}),c.jsxs("span",{className:"vend-tierbadge","aria-live":"polite",children:[Fa[p],c.jsx("span",{className:"vend-badge-long",children:` · 1 IN ${fr[p]}`}),` · UP TO ${Zt(jt[p]).replace(".00x","x")}`]},p),c.jsx("span",{className:"vend-topstrip-cut",children:hs}),cs]}),re&&_&&c.jsx("span",{"aria-hidden":!0,className:"vend-flexbreak"}),Z&&c.jsxs("div",{className:"vend-topstrip",children:[c.jsx("span",{className:"vend-topstrip-mark",children:"AUTOMAT"}),c.jsx("span",{className:"vend-tierbadge","aria-live":"polite",children:`${Fa[p].split(" · ")[0]} · UP TO ${Zt(jt[p]).replace(".00x","x")}`},p),c.jsxs("span",{className:"vend-topstrip-bal",children:[c.jsx("span",{className:"vend-topstrip-ballabel",children:"BALANCE"}),c.jsx(zw,{className:"vend-topstrip-balval",size:15,coin:!0,children:be(hc)})]}),c.jsx("span",{className:"vend-topstrip-cut",children:hs}),cs]}),c.jsxs("div",{style:{position:"relative",zIndex:1},className:"vend-stage",ref:s,children:[c.jsx("div",{"aria-hidden":!0,className:"vend-plateau-wrap",style:{position:"absolute",left:0,right:0,top:0,pointerEvents:"none"},children:c.jsx("div",{className:"vend-plateau-track",style:{width:"100%",maxWidth:520,margin:"0 auto",aspectRatio:"520 / 760",position:"relative"},children:c.jsx("div",{className:"vend-plateau",style:{position:"absolute",left:_r(bu.left),width:_r(bu.w),top:_r(ww),height:_r(F0),borderRadius:"50%",background:"radial-gradient(closest-side at 50% 50%, rgba(6,8,12,0.72) 0%, rgba(8,10,15,0.5) 46%, rgba(10,12,16,0) 100%)"}})})}),c.jsx("div",{className:"vend-turntable",ref:Ue,style:{width:"100%",maxWidth:520,margin:"0 auto",aspectRatio:"520 / 760"},children:zr.map((v,L)=>{const F=(L-dt)*P1,J=v===p,ee=h.dispensed;return c.jsx("div",{className:`vend-carousel-item${J?"":" is-back"}`,style:{transform:`translateZ(${-wu}px) rotateY(${F}deg) translateZ(${wu}px) rotateY(${-F}deg)`},children:c.jsx(qv,{phaseKind:J?m:"ready",dispensed:J?ee:Pw,packCount:J?ls:0,reducedMotion:t,tier:v,backdrop:!J,slotOrder:J?$??(m==="ready"?Pu(T,B):void 0):void 0,selectedSlots:J&&U?T:void 0,onToggleSlot:J&&U?ge:void 0,slotSelectEnabled:J&&U&&m==="ready",ledColor:b.cyan,marqueeHold:we})},v)})}),c.jsx("button",{type:"button",onClick:()=>tt(-1),disabled:m==="vending","aria-label":"Previous machine",className:"vend-arrow vend-arrow-prev",style:{...bn,position:"absolute",left:Y,top:"44%",zIndex:2,borderRadius:24,fontSize:18,color:b.dim,background:"rgba(4,6,9,0.72)",opacity:`calc(var(--vend-open-ui, 1) * ${m==="vending"?.35:1})`},children:"◀"}),c.jsx("button",{type:"button",onClick:()=>tt(1),disabled:m==="vending","aria-label":"Next machine",className:"vend-arrow vend-arrow-next",style:{...bn,position:"absolute",right:Y,top:"44%",zIndex:2,borderRadius:24,fontSize:18,color:b.dim,background:"rgba(4,6,9,0.72)",opacity:`calc(var(--vend-open-ui, 1) * ${m==="vending"?.35:1})`},children:"▶"}),re&&c.jsx("span",{"aria-hidden":!0,className:"vend-chassis-slab"}),re&&c.jsxs("aside",{className:`vend-console${V?" is-compact":""}`,"aria-label":"Machine console",style:{"--vend-reveal-dim":String(fc)},children:[c.jsx("span",{"aria-hidden":!0,className:"vend-screw is-tl"}),c.jsx("span",{"aria-hidden":!0,className:"vend-screw is-tr"}),c.jsx("span",{"aria-hidden":!0,className:"vend-screw is-bl"}),c.jsx("span",{"aria-hidden":!0,className:"vend-screw is-br"}),!_&&c.jsxs(c.Fragment,{children:[c.jsxs("div",{className:"vend-console-plate",children:[c.jsx("span",{className:"vend-console-brand",children:"SWOOBZ ORIGINALS"}),c.jsx("span",{className:"vend-console-mark",children:"AUTOMAT"})]}),c.jsx("span",{"aria-hidden":!0,className:"vend-console-air"})]}),c.jsxs("div",{className:"vend-console-bal",children:[c.jsx("span",{className:"vend-console-ballabel",children:"BALANCE"}),c.jsxs("span",{className:"vend-console-balrow",children:[c.jsx(Zo,{size:15,coin:!0,lamports:hc}),"USDC"]})]}),!_&&c.jsxs(c.Fragment,{children:[c.jsx("span",{"aria-hidden":!0,className:"vend-console-air"}),c.jsxs("div",{className:"vend-console-group",children:[c.jsx("div",{className:"vend-console-keys",children:nm}),c.jsx("div",{className:"vend-machine-caption",children:rm})]}),c.jsx("span",{"aria-hidden":!0,className:"vend-console-air"})]}),c.jsxs(rl,{wrap:!_,className:"vend-console-subplate",children:[!_&&c.jsx("span",{"aria-hidden":!0,className:"vend-screw is-tl"}),!_&&c.jsx("span",{"aria-hidden":!0,className:"vend-screw is-tr"}),c.jsxs("div",{className:"vend-console-block",children:[c.jsx("div",{className:"vend-console-label",children:"PACK PRICE · USDC"}),yc]}),c.jsxs("div",{className:"vend-console-block",children:[c.jsx("div",{className:"vend-console-label",children:_||V?c.jsx("span",{className:"vend-nb",children:`PACKS · MAX ${dn}`}):c.jsxs(c.Fragment,{children:[c.jsx("span",{className:"vend-nb",children:"PACKS THIS"})," ",c.jsx("span",{className:"vend-nb",children:`VEND · MAX ${dn} AT ONCE`})]})}),bc]}),c.jsxs("div",{className:"vend-console-totals","data-worst-total":pc.total,"data-worst-maxwin":pc.maxWin,children:[c.jsxs("div",{className:"vend-console-tot",children:[c.jsx("span",{children:"TOTAL"}),c.jsx(Zo,{size:12,lamports:e.totalCostLamports})]}),c.jsxs("div",{className:"vend-console-tot",children:[c.jsx("span",{children:"MAX WIN"}),c.jsx(Zo,{size:12,lamports:e.maxWinLamports})]})]})]}),!_&&c.jsx("span",{"aria-hidden":!0,className:"vend-console-air"}),Re&&c.jsxs(c.Fragment,{children:[c.jsxs(rl,{wrap:!0,className:"vend-console-subplate vend-console-slotcode",children:[c.jsx("span",{"aria-hidden":!0,className:"vend-screw is-tl"}),c.jsx("span",{"aria-hidden":!0,className:"vend-screw is-tr"}),c.jsxs("span",{className:"vend-codepanel-label",children:[c.jsx("span",{className:"vend-nb",children:"SLOT CODE · OPTIONAL"}),c.jsx("span",{className:"vend-sep-vh",children:" · "}),c.jsx("span",{className:"vend-nb",children:"SHELF THEN COLUMN"})]}),c.jsxs("div",{className:"vend-codebar",children:[kc,Ec,Sc]}),Cc,Tc]}),c.jsx("span",{"aria-hidden":!0,className:"vend-console-air"})]}),c.jsxs(rl,{wrap:!_,children:[gc,c.jsx("div",{className:"vend-disclosure-slot vend-disclosure-slot-desk",children:vc?c.jsx("span",{children:xc}):""})]}),!_&&c.jsx("span",{"aria-hidden":!0,className:"vend-console-air"}),!_&&c.jsxs("div",{className:"vend-console-group is-foot",children:[c.jsxs("div",{className:"vend-console-row",children:[hs,cs]}),uc.length>0&&Je&&c.jsx("div",{className:"vend-console-history",children:uc.slice(0,8).map((v,L)=>c.jsxs("div",{style:{fontFamily:b.mono,fontSize:11,fontWeight:700,lineHeight:"13px",textAlign:"center",padding:"3px 6px",borderRadius:7,border:`1.5px solid ${v.goldCount>0?b.gold:b.inkLine}`,background:`linear-gradient(180deg, #090b0e 0%, ${b.well} 100%)`,boxShadow:"inset 0 2px 4px rgba(0,0,0,0.75), 0 1px 0 rgba(255,255,255,0.5)",letterSpacing:"0.04em",color:v.goldCount>0?b.gold:v.won?b.amber:b.dim,textShadow:v.won||v.goldCount>0?`0 0 6px ${b.amberGlow}`:"none"},children:[be(v.totalPayoutLamports),c.jsxs("div",{className:"vend-history-mult",style:{fontSize:11,lineHeight:"13px",fontWeight:600},children:[Zt(v.aggregateBps),v.goldCount>0?` · ${v.goldCount}G`:""]})]},L))}),c.jsxs("div",{className:"vend-console-legal vend-balance",children:[c.jsx("span",{className:"vend-nb",children:"RTP 96.50% · PROVABLY FAIR"}),c.jsx("span",{className:"vend-sep-vh",children:" · "}),c.jsx("span",{className:"vend-nb",children:"PLAY SAFE · SET LIMITS"})]})]}),c.jsx("span",{"aria-hidden":!0,className:"vend-doodle"})]}),c.jsxs("div",{className:`vend-rail${tm?" is-collapsed":""}`,"aria-live":"polite",style:{minHeight:56,display:"flex",flexWrap:"wrap",gap:8,alignItems:"center",justifyContent:"center",marginTop:10,position:"relative",zIndex:2,background:ds?"rgba(6, 8, 12, 0.86)":"transparent",border:`1px solid ${ds?"rgba(13, 15, 21, 0.85)":"transparent"}`,borderRadius:12,padding:"6px 10px"},children:[m!=="settled"&&ar.length>0&&c.jsx("div",{className:"vend-chipstrip",ref:ss,children:mc.map((v,L)=>c.jsx(ud,{pack:v,delayMs:t?0:L===mc.length-1?Iw:0,hidden:E&&!t},v.packIndex))}),m==="ready"&&U&&!Re&&c.jsxs(c.Fragment,{children:[c.jsxs("div",{className:"vend-codebar",children:[kc,Ec,Sc]}),Tc]}),_&&m!=="vending"&&c.jsxs("div",{className:"vend-raillegal vend-balance",ref:qe,children:[c.jsx("span",{className:"vend-nb",children:"RTP 96.50% · PROVABLY FAIR"}),c.jsx("span",{className:"vend-sep-vh",children:" · "}),c.jsx("span",{className:"vend-nb",children:"PLAY SAFE · SET LIMITS"})]}),m==="vending"&&c.jsxs("div",{className:"vend-railstatus",children:[c.jsxs("span",{className:"vend-railstatus-count vend-nb",children:["VENDING ",h.dispensed.length,"/",ls]}),E&&!t?null:c.jsx("span",{className:"vend-railstatus-tray vend-nb",children:` · TRAY ${be(h.trayLamports)}`}),h.committedSeedHashHex&&c.jsxs("span",{className:"vend-seedline",children:[c.jsx("span",{className:"vend-nb",children:"SEED COMMITTED · "}),c.jsxs("span",{className:"vend-seedhash",children:[h.committedSeedHashHex.slice(0,16),"…"]}),c.jsx("span",{className:"vend-nb vend-seedtail",children:" · REVEALED ON THE RECEIPT"})]})]})]}),!Z&&U&&!Re&&c.jsxs("div",{className:"vend-codepanel",ref:Ot,children:[c.jsx("span",{"aria-hidden":!0,className:"vend-screw is-tl"}),c.jsx("span",{"aria-hidden":!0,className:"vend-screw is-tr"}),c.jsx("span",{className:"vend-codepanel-label",children:"SLOT CODE · OPTIONAL · SHELF THEN COLUMN"}),Cc]}),h.phase.kind==="settled"&&E&&!t&&!C&&h.phase.outcome.packs.length>0&&c.jsx(ay,{outcome:h.phase.outcome,tier:p,onFinish:()=>D(!0)}),h.phase.kind==="settled"&&(!E||t||C)&&c.jsx(sy,{outcome:h.phase.outcome,onCollect:e.acknowledgeSettlement})]}),Z?c.jsxs("div",{className:"vend-controls vend-controls-portrait",style:{display:"flex",flexDirection:"column",gap:5,position:"relative",zIndex:3},children:[c.jsx("div",{className:"vend-disclosure-slot",children:vc?xc:""}),gc,c.jsxs("div",{className:"vend-portrait-row",children:[c.jsxs("div",{className:"vend-stepper-cluster",children:[c.jsx("span",{className:"vend-stepper-label",children:"PACK PRICE · USDC"}),yc]}),c.jsxs("div",{className:"vend-stepper-cluster",children:[c.jsxs("span",{className:"vend-stepper-label",children:["PACKS · MAX ",dn]}),bc]})]})]}):null,Z&&c.jsxs("div",{className:"vend-moneystrip",ref:Me,children:[c.jsxs("div",{className:"vend-money-line vend-balance",children:["TOTAL ",c.jsx("b",{children:be(e.totalCostLamports)})," · MAX WIN"," ",c.jsx("b",{className:"vend-money-max",children:be(e.maxWinLamports)})]}),c.jsx("div",{className:"vend-money-legal vend-balance",children:"RTP 96.50% · PROVABLY FAIR · PLAY SAFE · SET LIMITS"})]})]}),n&&c.jsx("div",{role:"dialog","aria-modal":"true","aria-label":"How it works",onClick:()=>r(!1),style:{position:"fixed",inset:0,zIndex:30,display:"flex",alignItems:"center",justifyContent:"center",background:"rgba(3, 5, 8, 0.7)",backdropFilter:"blur(4px)",WebkitBackdropFilter:"blur(4px)",padding:16},children:c.jsx("div",{onClick:v=>v.stopPropagation(),style:{width:"min(480px, 100%)"},children:c.jsxs(Q0,{className:"vend-card-help",style:{maxHeight:"86dvh",display:"flex",flexDirection:"column"},children:[c.jsxs("div",{className:"vend-help-head",style:{display:"flex",justifyContent:"space-between",alignItems:"center",flex:"0 0 auto"},children:[c.jsx($w,{children:"HOW IT WORKS"}),c.jsx("button",{type:"button",onClick:()=>r(!1),"aria-label":"Close",style:{...bn,borderRadius:22,color:"var(--sk-ink)",marginRight:5,display:"inline-flex",alignItems:"center",justifyContent:"center"},children:c.jsx("svg",{"aria-hidden":!0,width:"13",height:"13",viewBox:"0 0 13 13",fill:"none",children:c.jsx("path",{d:"M2 2l9 9M11 2l-9 9",stroke:"currentColor",strokeWidth:"2.2",strokeLinecap:"round"})})})]}),c.jsx("div",{className:`vend-help-scroll${o?"":" is-static"}${l?" is-scrolled":""}`,ref:a,onScroll:v=>d(v.currentTarget.scrollTop>0),children:c.jsxs("div",{style:{fontSize:13,color:"var(--sk-ink-soft)",lineHeight:1.65},children:[c.jsx("div",{style:{color:"var(--sk-ink)",fontWeight:700,marginBottom:4},children:"The machines"}),c.jsxs("div",{style:{marginBottom:12},children:[_||Z?"Three machines stand on the turntable. Switch with the arrows or the arrow keys:":"Three machines stand on the turntable. Switch with the arrows, the arrow keys or the buttons:",dc.map(v=>c.jsxs("div",{style:{display:"flex",alignItems:"center",gap:8,marginTop:6},children:[c.jsx("span",{"aria-hidden":!0,style:{width:8,height:8,borderRadius:4,background:Mt[v].led,boxShadow:`0 0 6px ${Mt[v].led}`,flexShrink:0}}),c.jsxs("span",{style:{fontFamily:b.mono,fontSize:12},children:[Fa[v]," · 1 IN ",fr[v]," VENDS GOLD · UP TO"," ",Zt(jt[v]).replace(".00x","x")]})]},v))]}),c.jsx("div",{style:{color:"var(--sk-ink)",fontWeight:700,marginBottom:4},children:"Buying packs"}),c.jsxs("div",{style:{marginBottom:12},children:["Pick a pack price and how many packs to vend (1 to ",dn,", all in one buy). Every pack holds one multiplier of its own price. TOTAL is what you pay; MAX WIN is the ceiling if every pack hit the top."]}),c.jsx("div",{style:{color:"var(--sk-ink)",fontWeight:700,marginBottom:4},children:"The reveal"}),c.jsx("div",{style:{marginBottom:12},children:"With CUTSCENE on, your packs rip open as cards: tap to fast-forward, tap again to continue, or press SKIP for the result. While the machine is still vending, the big button becomes SKIP and shows all packs at once. Gold cards are the rare big multipliers."}),c.jsx("div",{style:{color:"var(--sk-ink)",fontWeight:700,marginBottom:4},children:"Slot codes"}),U?c.jsx("div",{style:{marginBottom:12},children:"You can point at the shelves you want your packs pulled from. Punch a code like A1, or tap the glass. It is a preference, nothing more: pick where your packs come from, your odds are the same either way. Every pack is decided the moment you press VEND, from the committed seed and the pack's position in your order, and no slot is luckier than another. Pick fewer slots than packs and the machine fills the rest itself."}):c.jsx("div",{style:{marginBottom:12},children:"Slot codes are available on larger screens. They never change your odds."}),c.jsx("div",{style:{color:"var(--sk-ink)",fontWeight:700,marginBottom:4},children:"Fairness"}),c.jsx("div",{style:{marginBottom:12},children:'Every machine pays 96.50 of every 100 staked over the long run. Outcomes are locked the moment you press VEND: the seed hash is shown during the vend, and the receipt reveals the seed and re-checks every pack on your own screen (the "ROUND VERIFIED" line).'})]})}),c.jsx("div",{className:"vend-help-foot",children:"PLAY SAFE · SET LIMITS BEFORE YOU PLAY"})]})})}),c.jsx("span",{"aria-live":"polite",style:{position:"absolute",width:1,height:1,overflow:"hidden",clip:"rect(0 0 0 0)"},children:m==="vending"?`Vending pack ${h.dispensed.length} of ${ls}`:ct?"Opening your packs.":Ge?`Tray served. Total ${be(Ge.totalPayoutLamports)} USDC.`:""}),c.jsx("span",{style:{display:"none"},"data-vend-step-ms":v0})]})}const J0=document.getElementById("root");if(!J0)throw new Error("#root not found");l0(J0).render(c.jsx(k.StrictMode,{children:c.jsx(ly,{})}));
