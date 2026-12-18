(function(){const t=document.createElement("link").relList;if(t&&t.supports&&t.supports("modulepreload"))return;for(const a of document.querySelectorAll('link[rel="modulepreload"]'))r(a);new MutationObserver(a=>{for(const o of a)if(o.type==="childList")for(const i of o.addedNodes)i.tagName==="LINK"&&i.rel==="modulepreload"&&r(i)}).observe(document,{childList:!0,subtree:!0});function n(a){const o={};return a.integrity&&(o.integrity=a.integrity),a.referrerPolicy&&(o.referrerPolicy=a.referrerPolicy),a.crossOrigin==="use-credentials"?o.credentials="include":a.crossOrigin==="anonymous"?o.credentials="omit":o.credentials="same-origin",o}function r(a){if(a.ep)return;a.ep=!0;const o=n(a);fetch(a.href,o)}})();var Mu={exports:{}},Ui={},Du={exports:{}},Q={};/**
 * @license React
 * react.production.min.js
 *
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */var bo=Symbol.for("react.element"),V0=Symbol.for("react.portal"),G0=Symbol.for("react.fragment"),K0=Symbol.for("react.strict_mode"),X0=Symbol.for("react.profiler"),Y0=Symbol.for("react.provider"),Q0=Symbol.for("react.context"),q0=Symbol.for("react.forward_ref"),Z0=Symbol.for("react.suspense"),J0=Symbol.for("react.memo"),em=Symbol.for("react.lazy"),wc=Symbol.iterator;function tm(e){return e===null||typeof e!="object"?null:(e=wc&&e[wc]||e["@@iterator"],typeof e=="function"?e:null)}var $u={isMounted:function(){return!1},enqueueForceUpdate:function(){},enqueueReplaceState:function(){},enqueueSetState:function(){}},Hu=Object.assign,ju={};function fa(e,t,n){this.props=e,this.context=t,this.refs=ju,this.updater=n||$u}fa.prototype.isReactComponent={};fa.prototype.setState=function(e,t){if(typeof e!="object"&&typeof e!="function"&&e!=null)throw Error("setState(...): takes an object of state variables to update or a function which returns an object of state variables.");this.updater.enqueueSetState(this,e,t,"setState")};fa.prototype.forceUpdate=function(e){this.updater.enqueueForceUpdate(this,e,"forceUpdate")};function zu(){}zu.prototype=fa.prototype;function cd(e,t,n){this.props=e,this.context=t,this.refs=ju,this.updater=n||$u}var hd=cd.prototype=new zu;hd.constructor=cd;Hu(hd,fa.prototype);hd.isPureReactComponent=!0;var yc=Array.isArray,Fu=Object.prototype.hasOwnProperty,ud={current:null},Bu={key:!0,ref:!0,__self:!0,__source:!0};function Wu(e,t,n){var r,a={},o=null,i=null;if(t!=null)for(r in t.ref!==void 0&&(i=t.ref),t.key!==void 0&&(o=""+t.key),t)Fu.call(t,r)&&!Bu.hasOwnProperty(r)&&(a[r]=t[r]);var l=arguments.length-2;if(l===1)a.children=n;else if(1<l){for(var d=Array(l),u=0;u<l;u++)d[u]=arguments[u+2];a.children=d}if(e&&e.defaultProps)for(r in l=e.defaultProps,l)a[r]===void 0&&(a[r]=l[r]);return{$$typeof:bo,type:e,key:o,ref:i,props:a,_owner:ud.current}}function nm(e,t){return{$$typeof:bo,type:e.type,key:t,ref:e.ref,props:e.props,_owner:e._owner}}function pd(e){return typeof e=="object"&&e!==null&&e.$$typeof===bo}function rm(e){var t={"=":"=0",":":"=2"};return"$"+e.replace(/[=:]/g,function(n){return t[n]})}var bc=/\/+/g;function ps(e,t){return typeof e=="object"&&e!==null&&e.key!=null?rm(""+e.key):t.toString(36)}function Jo(e,t,n,r,a){var o=typeof e;(o==="undefined"||o==="boolean")&&(e=null);var i=!1;if(e===null)i=!0;else switch(o){case"string":case"number":i=!0;break;case"object":switch(e.$$typeof){case bo:case V0:i=!0}}if(i)return i=e,a=a(i),e=r===""?"."+ps(i,0):r,yc(a)?(n="",e!=null&&(n=e.replace(bc,"$&/")+"/"),Jo(a,t,n,"",function(u){return u})):a!=null&&(pd(a)&&(a=nm(a,n+(!a.key||i&&i.key===a.key?"":(""+a.key).replace(bc,"$&/")+"/")+e)),t.push(a)),1;if(i=0,r=r===""?".":r+":",yc(e))for(var l=0;l<e.length;l++){o=e[l];var d=r+ps(o,l);i+=Jo(o,t,n,d,a)}else if(d=tm(e),typeof d=="function")for(e=d.call(e),l=0;!(o=e.next()).done;)o=o.value,d=r+ps(o,l++),i+=Jo(o,t,n,d,a);else if(o==="object")throw t=String(e),Error("Objects are not valid as a React child (found: "+(t==="[object Object]"?"object with keys {"+Object.keys(e).join(", ")+"}":t)+"). If you meant to render a collection of children, use an array instead.");return i}function _o(e,t,n){if(e==null)return e;var r=[],a=0;return Jo(e,r,"","",function(o){return t.call(n,o,a++)}),r}function am(e){if(e._status===-1){var t=e._result;t=t(),t.then(function(n){(e._status===0||e._status===-1)&&(e._status=1,e._result=n)},function(n){(e._status===0||e._status===-1)&&(e._status=2,e._result=n)}),e._status===-1&&(e._status=0,e._result=t)}if(e._status===1)return e._result.default;throw e._result}var tt={current:null},ei={transition:null},om={ReactCurrentDispatcher:tt,ReactCurrentBatchConfig:ei,ReactCurrentOwner:ud};function Uu(){throw Error("act(...) is not supported in production builds of React.")}Q.Children={map:_o,forEach:function(e,t,n){_o(e,function(){t.apply(this,arguments)},n)},count:function(e){var t=0;return _o(e,function(){t++}),t},toArray:function(e){return _o(e,function(t){return t})||[]},only:function(e){if(!pd(e))throw Error("React.Children.only expected to receive a single React element child.");return e}};Q.Component=fa;Q.Fragment=G0;Q.Profiler=X0;Q.PureComponent=cd;Q.StrictMode=K0;Q.Suspense=Z0;Q.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED=om;Q.act=Uu;Q.cloneElement=function(e,t,n){if(e==null)throw Error("React.cloneElement(...): The argument must be a React element, but you passed "+e+".");var r=Hu({},e.props),a=e.key,o=e.ref,i=e._owner;if(t!=null){if(t.ref!==void 0&&(o=t.ref,i=ud.current),t.key!==void 0&&(a=""+t.key),e.type&&e.type.defaultProps)var l=e.type.defaultProps;for(d in t)Fu.call(t,d)&&!Bu.hasOwnProperty(d)&&(r[d]=t[d]===void 0&&l!==void 0?l[d]:t[d])}var d=arguments.length-2;if(d===1)r.children=n;else if(1<d){l=Array(d);for(var u=0;u<d;u++)l[u]=arguments[u+2];r.children=l}return{$$typeof:bo,type:e.type,key:a,ref:o,props:r,_owner:i}};Q.createContext=function(e){return e={$$typeof:Q0,_currentValue:e,_currentValue2:e,_threadCount:0,Provider:null,Consumer:null,_defaultValue:null,_globalName:null},e.Provider={$$typeof:Y0,_context:e},e.Consumer=e};Q.createElement=Wu;Q.createFactory=function(e){var t=Wu.bind(null,e);return t.type=e,t};Q.createRef=function(){return{current:null}};Q.forwardRef=function(e){return{$$typeof:q0,render:e}};Q.isValidElement=pd;Q.lazy=function(e){return{$$typeof:em,_payload:{_status:-1,_result:e},_init:am}};Q.memo=function(e,t){return{$$typeof:J0,type:e,compare:t===void 0?null:t}};Q.startTransition=function(e){var t=ei.transition;ei.transition={};try{e()}finally{ei.transition=t}};Q.unstable_act=Uu;Q.useCallback=function(e,t){return tt.current.useCallback(e,t)};Q.useContext=function(e){return tt.current.useContext(e)};Q.useDebugValue=function(){};Q.useDeferredValue=function(e){return tt.current.useDeferredValue(e)};Q.useEffect=function(e,t){return tt.current.useEffect(e,t)};Q.useId=function(){return tt.current.useId()};Q.useImperativeHandle=function(e,t,n){return tt.current.useImperativeHandle(e,t,n)};Q.useInsertionEffect=function(e,t){return tt.current.useInsertionEffect(e,t)};Q.useLayoutEffect=function(e,t){return tt.current.useLayoutEffect(e,t)};Q.useMemo=function(e,t){return tt.current.useMemo(e,t)};Q.useReducer=function(e,t,n){return tt.current.useReducer(e,t,n)};Q.useRef=function(e){return tt.current.useRef(e)};Q.useState=function(e){return tt.current.useState(e)};Q.useSyncExternalStore=function(e,t,n){return tt.current.useSyncExternalStore(e,t,n)};Q.useTransition=function(){return tt.current.useTransition()};Q.version="18.3.1";Du.exports=Q;var k=Du.exports;/**
 * @license React
 * react-jsx-runtime.production.min.js
 *
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */var im=k,sm=Symbol.for("react.element"),lm=Symbol.for("react.fragment"),dm=Object.prototype.hasOwnProperty,cm=im.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED.ReactCurrentOwner,hm={key:!0,ref:!0,__self:!0,__source:!0};function Vu(e,t,n){var r,a={},o=null,i=null;n!==void 0&&(o=""+n),t.key!==void 0&&(o=""+t.key),t.ref!==void 0&&(i=t.ref);for(r in t)dm.call(t,r)&&!hm.hasOwnProperty(r)&&(a[r]=t[r]);if(e&&e.defaultProps)for(r in t=e.defaultProps,t)a[r]===void 0&&(a[r]=t[r]);return{$$typeof:sm,type:e,key:o,ref:i,props:a,_owner:cm.current}}Ui.Fragment=lm;Ui.jsx=Vu;Ui.jsxs=Vu;Mu.exports=Ui;var c=Mu.exports,Gu={exports:{}},Rt={},Ku={exports:{}},Xu={};/**
 * @license React
 * scheduler.production.min.js
 *
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */(function(e){function t(_,F){var U=_.length;_.push(F);e:for(;0<U;){var M=U-1>>>1,K=_[M];if(0<a(K,F))_[M]=F,_[U]=K,U=M;else break e}}function n(_){return _.length===0?null:_[0]}function r(_){if(_.length===0)return null;var F=_[0],U=_.pop();if(U!==F){_[0]=U;e:for(var M=0,K=_.length,Ce=K>>>1;M<Ce;){var X=2*(M+1)-1,Ne=_[X],oe=X+1,We=_[oe];if(0>a(Ne,U))oe<K&&0>a(We,Ne)?(_[M]=We,_[oe]=U,M=oe):(_[M]=Ne,_[X]=U,M=X);else if(oe<K&&0>a(We,U))_[M]=We,_[oe]=U,M=oe;else break e}}return F}function a(_,F){var U=_.sortIndex-F.sortIndex;return U!==0?U:_.id-F.id}if(typeof performance=="object"&&typeof performance.now=="function"){var o=performance;e.unstable_now=function(){return o.now()}}else{var i=Date,l=i.now();e.unstable_now=function(){return i.now()-l}}var d=[],u=[],g=1,x=null,w=3,E=!1,R=!1,C=!1,j=typeof setTimeout=="function"?setTimeout:null,h=typeof clearTimeout=="function"?clearTimeout:null,p=typeof setImmediate<"u"?setImmediate:null;typeof navigator<"u"&&navigator.scheduling!==void 0&&navigator.scheduling.isInputPending!==void 0&&navigator.scheduling.isInputPending.bind(navigator.scheduling);function f(_){for(var F=n(u);F!==null;){if(F.callback===null)r(u);else if(F.startTime<=_)r(u),F.sortIndex=F.expirationTime,t(d,F);else break;F=n(u)}}function m(_){if(C=!1,f(_),!R)if(n(d)!==null)R=!0,at(y);else{var F=n(u);F!==null&&gt(m,F.startTime-_)}}function y(_,F){R=!1,C&&(C=!1,h(A),A=-1),E=!0;var U=w;try{for(f(F),x=n(d);x!==null&&(!(x.expirationTime>F)||_&&!W());){var M=x.callback;if(typeof M=="function"){x.callback=null,w=x.priorityLevel;var K=M(x.expirationTime<=F);F=e.unstable_now(),typeof K=="function"?x.callback=K:x===n(d)&&r(d),f(F)}else r(d);x=n(d)}if(x!==null)var Ce=!0;else{var X=n(u);X!==null&&gt(m,X.startTime-F),Ce=!1}return Ce}finally{x=null,w=U,E=!1}}var s=!1,T=null,A=-1,$=5,O=-1;function W(){return!(e.unstable_now()-O<$)}function be(){if(T!==null){var _=e.unstable_now();O=_;var F=!0;try{F=T(!0,_)}finally{F?de():(s=!1,T=null)}}else s=!1}var de;if(typeof p=="function")de=function(){p(be)};else if(typeof MessageChannel<"u"){var Te=new MessageChannel,rt=Te.port2;Te.port1.onmessage=be,de=function(){rt.postMessage(null)}}else de=function(){j(be,0)};function at(_){T=_,s||(s=!0,de())}function gt(_,F){A=j(function(){_(e.unstable_now())},F)}e.unstable_IdlePriority=5,e.unstable_ImmediatePriority=1,e.unstable_LowPriority=4,e.unstable_NormalPriority=3,e.unstable_Profiling=null,e.unstable_UserBlockingPriority=2,e.unstable_cancelCallback=function(_){_.callback=null},e.unstable_continueExecution=function(){R||E||(R=!0,at(y))},e.unstable_forceFrameRate=function(_){0>_||125<_?console.error("forceFrameRate takes a positive int between 0 and 125, forcing frame rates higher than 125 fps is not supported"):$=0<_?Math.floor(1e3/_):5},e.unstable_getCurrentPriorityLevel=function(){return w},e.unstable_getFirstCallbackNode=function(){return n(d)},e.unstable_next=function(_){switch(w){case 1:case 2:case 3:var F=3;break;default:F=w}var U=w;w=F;try{return _()}finally{w=U}},e.unstable_pauseExecution=function(){},e.unstable_requestPaint=function(){},e.unstable_runWithPriority=function(_,F){switch(_){case 1:case 2:case 3:case 4:case 5:break;default:_=3}var U=w;w=_;try{return F()}finally{w=U}},e.unstable_scheduleCallback=function(_,F,U){var M=e.unstable_now();switch(typeof U=="object"&&U!==null?(U=U.delay,U=typeof U=="number"&&0<U?M+U:M):U=M,_){case 1:var K=-1;break;case 2:K=250;break;case 5:K=1073741823;break;case 4:K=1e4;break;default:K=5e3}return K=U+K,_={id:g++,callback:F,priorityLevel:_,startTime:U,expirationTime:K,sortIndex:-1},U>M?(_.sortIndex=U,t(u,_),n(d)===null&&_===n(u)&&(C?(h(A),A=-1):C=!0,gt(m,U-M))):(_.sortIndex=K,t(d,_),R||E||(R=!0,at(y))),_},e.unstable_shouldYield=W,e.unstable_wrapCallback=function(_){var F=w;return function(){var U=w;w=F;try{return _.apply(this,arguments)}finally{w=U}}}})(Xu);Ku.exports=Xu;var um=Ku.exports;/**
 * @license React
 * react-dom.production.min.js
 *
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */var pm=k,Ct=um;function N(e){for(var t="https://reactjs.org/docs/error-decoder.html?invariant="+e,n=1;n<arguments.length;n++)t+="&args[]="+encodeURIComponent(arguments[n]);return"Minified React error #"+e+"; visit "+t+" for the full message or use the non-minified dev environment for full errors and additional helpful warnings."}var Yu=new Set,eo={};function br(e,t){sa(e,t),sa(e+"Capture",t)}function sa(e,t){for(eo[e]=t,e=0;e<t.length;e++)Yu.add(t[e])}var Tn=!(typeof window>"u"||typeof window.document>"u"||typeof window.document.createElement>"u"),rl=Object.prototype.hasOwnProperty,fm=/^[:A-Z_a-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u02FF\u0370-\u037D\u037F-\u1FFF\u200C-\u200D\u2070-\u218F\u2C00-\u2FEF\u3001-\uD7FF\uF900-\uFDCF\uFDF0-\uFFFD][:A-Z_a-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u02FF\u0370-\u037D\u037F-\u1FFF\u200C-\u200D\u2070-\u218F\u2C00-\u2FEF\u3001-\uD7FF\uF900-\uFDCF\uFDF0-\uFFFD\-.0-9\u00B7\u0300-\u036F\u203F-\u2040]*$/,kc={},Ec={};function mm(e){return rl.call(Ec,e)?!0:rl.call(kc,e)?!1:fm.test(e)?Ec[e]=!0:(kc[e]=!0,!1)}function gm(e,t,n,r){if(n!==null&&n.type===0)return!1;switch(typeof t){case"function":case"symbol":return!0;case"boolean":return r?!1:n!==null?!n.acceptsBooleans:(e=e.toLowerCase().slice(0,5),e!=="data-"&&e!=="aria-");default:return!1}}function vm(e,t,n,r){if(t===null||typeof t>"u"||gm(e,t,n,r))return!0;if(r)return!1;if(n!==null)switch(n.type){case 3:return!t;case 4:return t===!1;case 5:return isNaN(t);case 6:return isNaN(t)||1>t}return!1}function nt(e,t,n,r,a,o,i){this.acceptsBooleans=t===2||t===3||t===4,this.attributeName=r,this.attributeNamespace=a,this.mustUseProperty=n,this.propertyName=e,this.type=t,this.sanitizeURL=o,this.removeEmptyString=i}var Be={};"children dangerouslySetInnerHTML defaultValue defaultChecked innerHTML suppressContentEditableWarning suppressHydrationWarning style".split(" ").forEach(function(e){Be[e]=new nt(e,0,!1,e,null,!1,!1)});[["acceptCharset","accept-charset"],["className","class"],["htmlFor","for"],["httpEquiv","http-equiv"]].forEach(function(e){var t=e[0];Be[t]=new nt(t,1,!1,e[1],null,!1,!1)});["contentEditable","draggable","spellCheck","value"].forEach(function(e){Be[e]=new nt(e,2,!1,e.toLowerCase(),null,!1,!1)});["autoReverse","externalResourcesRequired","focusable","preserveAlpha"].forEach(function(e){Be[e]=new nt(e,2,!1,e,null,!1,!1)});"allowFullScreen async autoFocus autoPlay controls default defer disabled disablePictureInPicture disableRemotePlayback formNoValidate hidden loop noModule noValidate open playsInline readOnly required reversed scoped seamless itemScope".split(" ").forEach(function(e){Be[e]=new nt(e,3,!1,e.toLowerCase(),null,!1,!1)});["checked","multiple","muted","selected"].forEach(function(e){Be[e]=new nt(e,3,!0,e,null,!1,!1)});["capture","download"].forEach(function(e){Be[e]=new nt(e,4,!1,e,null,!1,!1)});["cols","rows","size","span"].forEach(function(e){Be[e]=new nt(e,6,!1,e,null,!1,!1)});["rowSpan","start"].forEach(function(e){Be[e]=new nt(e,5,!1,e.toLowerCase(),null,!1,!1)});var fd=/[\-:]([a-z])/g;function md(e){return e[1].toUpperCase()}"accent-height alignment-baseline arabic-form baseline-shift cap-height clip-path clip-rule color-interpolation color-interpolation-filters color-profile color-rendering dominant-baseline enable-background fill-opacity fill-rule flood-color flood-opacity font-family font-size font-size-adjust font-stretch font-style font-variant font-weight glyph-name glyph-orientation-horizontal glyph-orientation-vertical horiz-adv-x horiz-origin-x image-rendering letter-spacing lighting-color marker-end marker-mid marker-start overline-position overline-thickness paint-order panose-1 pointer-events rendering-intent shape-rendering stop-color stop-opacity strikethrough-position strikethrough-thickness stroke-dasharray stroke-dashoffset stroke-linecap stroke-linejoin stroke-miterlimit stroke-opacity stroke-width text-anchor text-decoration text-rendering underline-position underline-thickness unicode-bidi unicode-range units-per-em v-alphabetic v-hanging v-ideographic v-mathematical vector-effect vert-adv-y vert-origin-x vert-origin-y word-spacing writing-mode xmlns:xlink x-height".split(" ").forEach(function(e){var t=e.replace(fd,md);Be[t]=new nt(t,1,!1,e,null,!1,!1)});"xlink:actuate xlink:arcrole xlink:role xlink:show xlink:title xlink:type".split(" ").forEach(function(e){var t=e.replace(fd,md);Be[t]=new nt(t,1,!1,e,"http://www.w3.org/1999/xlink",!1,!1)});["xml:base","xml:lang","xml:space"].forEach(function(e){var t=e.replace(fd,md);Be[t]=new nt(t,1,!1,e,"http://www.w3.org/XML/1998/namespace",!1,!1)});["tabIndex","crossOrigin"].forEach(function(e){Be[e]=new nt(e,1,!1,e.toLowerCase(),null,!1,!1)});Be.xlinkHref=new nt("xlinkHref",1,!1,"xlink:href","http://www.w3.org/1999/xlink",!0,!1);["src","href","action","formAction"].forEach(function(e){Be[e]=new nt(e,1,!1,e.toLowerCase(),null,!0,!0)});function gd(e,t,n,r){var a=Be.hasOwnProperty(t)?Be[t]:null;(a!==null?a.type!==0:r||!(2<t.length)||t[0]!=="o"&&t[0]!=="O"||t[1]!=="n"&&t[1]!=="N")&&(vm(t,n,a,r)&&(n=null),r||a===null?mm(t)&&(n===null?e.removeAttribute(t):e.setAttribute(t,""+n)):a.mustUseProperty?e[a.propertyName]=n===null?a.type===3?!1:"":n:(t=a.attributeName,r=a.attributeNamespace,n===null?e.removeAttribute(t):(a=a.type,n=a===3||a===4&&n===!0?"":""+n,r?e.setAttributeNS(r,t,n):e.setAttribute(t,n))))}var An=pm.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED,No=Symbol.for("react.element"),zr=Symbol.for("react.portal"),Fr=Symbol.for("react.fragment"),vd=Symbol.for("react.strict_mode"),al=Symbol.for("react.profiler"),Qu=Symbol.for("react.provider"),qu=Symbol.for("react.context"),xd=Symbol.for("react.forward_ref"),ol=Symbol.for("react.suspense"),il=Symbol.for("react.suspense_list"),wd=Symbol.for("react.memo"),Dn=Symbol.for("react.lazy"),Zu=Symbol.for("react.offscreen"),Sc=Symbol.iterator;function va(e){return e===null||typeof e!="object"?null:(e=Sc&&e[Sc]||e["@@iterator"],typeof e=="function"?e:null)}var ye=Object.assign,fs;function Oa(e){if(fs===void 0)try{throw Error()}catch(n){var t=n.stack.trim().match(/\n( *(at )?)/);fs=t&&t[1]||""}return`
`+fs+e}var ms=!1;function gs(e,t){if(!e||ms)return"";ms=!0;var n=Error.prepareStackTrace;Error.prepareStackTrace=void 0;try{if(t)if(t=function(){throw Error()},Object.defineProperty(t.prototype,"props",{set:function(){throw Error()}}),typeof Reflect=="object"&&Reflect.construct){try{Reflect.construct(t,[])}catch(u){var r=u}Reflect.construct(e,[],t)}else{try{t.call()}catch(u){r=u}e.call(t.prototype)}else{try{throw Error()}catch(u){r=u}e()}}catch(u){if(u&&r&&typeof u.stack=="string"){for(var a=u.stack.split(`
`),o=r.stack.split(`
`),i=a.length-1,l=o.length-1;1<=i&&0<=l&&a[i]!==o[l];)l--;for(;1<=i&&0<=l;i--,l--)if(a[i]!==o[l]){if(i!==1||l!==1)do if(i--,l--,0>l||a[i]!==o[l]){var d=`
`+a[i].replace(" at new "," at ");return e.displayName&&d.includes("<anonymous>")&&(d=d.replace("<anonymous>",e.displayName)),d}while(1<=i&&0<=l);break}}}finally{ms=!1,Error.prepareStackTrace=n}return(e=e?e.displayName||e.name:"")?Oa(e):""}function xm(e){switch(e.tag){case 5:return Oa(e.type);case 16:return Oa("Lazy");case 13:return Oa("Suspense");case 19:return Oa("SuspenseList");case 0:case 2:case 15:return e=gs(e.type,!1),e;case 11:return e=gs(e.type.render,!1),e;case 1:return e=gs(e.type,!0),e;default:return""}}function sl(e){if(e==null)return null;if(typeof e=="function")return e.displayName||e.name||null;if(typeof e=="string")return e;switch(e){case Fr:return"Fragment";case zr:return"Portal";case al:return"Profiler";case vd:return"StrictMode";case ol:return"Suspense";case il:return"SuspenseList"}if(typeof e=="object")switch(e.$$typeof){case qu:return(e.displayName||"Context")+".Consumer";case Qu:return(e._context.displayName||"Context")+".Provider";case xd:var t=e.render;return e=e.displayName,e||(e=t.displayName||t.name||"",e=e!==""?"ForwardRef("+e+")":"ForwardRef"),e;case wd:return t=e.displayName||null,t!==null?t:sl(e.type)||"Memo";case Dn:t=e._payload,e=e._init;try{return sl(e(t))}catch{}}return null}function wm(e){var t=e.type;switch(e.tag){case 24:return"Cache";case 9:return(t.displayName||"Context")+".Consumer";case 10:return(t._context.displayName||"Context")+".Provider";case 18:return"DehydratedFragment";case 11:return e=t.render,e=e.displayName||e.name||"",t.displayName||(e!==""?"ForwardRef("+e+")":"ForwardRef");case 7:return"Fragment";case 5:return t;case 4:return"Portal";case 3:return"Root";case 6:return"Text";case 16:return sl(t);case 8:return t===vd?"StrictMode":"Mode";case 22:return"Offscreen";case 12:return"Profiler";case 21:return"Scope";case 13:return"Suspense";case 19:return"SuspenseList";case 25:return"TracingMarker";case 1:case 0:case 17:case 2:case 14:case 15:if(typeof t=="function")return t.displayName||t.name||null;if(typeof t=="string")return t}return null}function qn(e){switch(typeof e){case"boolean":case"number":case"string":case"undefined":return e;case"object":return e;default:return""}}function Ju(e){var t=e.type;return(e=e.nodeName)&&e.toLowerCase()==="input"&&(t==="checkbox"||t==="radio")}function ym(e){var t=Ju(e)?"checked":"value",n=Object.getOwnPropertyDescriptor(e.constructor.prototype,t),r=""+e[t];if(!e.hasOwnProperty(t)&&typeof n<"u"&&typeof n.get=="function"&&typeof n.set=="function"){var a=n.get,o=n.set;return Object.defineProperty(e,t,{configurable:!0,get:function(){return a.call(this)},set:function(i){r=""+i,o.call(this,i)}}),Object.defineProperty(e,t,{enumerable:n.enumerable}),{getValue:function(){return r},setValue:function(i){r=""+i},stopTracking:function(){e._valueTracker=null,delete e[t]}}}}function Ao(e){e._valueTracker||(e._valueTracker=ym(e))}function ep(e){if(!e)return!1;var t=e._valueTracker;if(!t)return!0;var n=t.getValue(),r="";return e&&(r=Ju(e)?e.checked?"true":"false":e.value),e=r,e!==n?(t.setValue(e),!0):!1}function gi(e){if(e=e||(typeof document<"u"?document:void 0),typeof e>"u")return null;try{return e.activeElement||e.body}catch{return e.body}}function ll(e,t){var n=t.checked;return ye({},t,{defaultChecked:void 0,defaultValue:void 0,value:void 0,checked:n??e._wrapperState.initialChecked})}function Tc(e,t){var n=t.defaultValue==null?"":t.defaultValue,r=t.checked!=null?t.checked:t.defaultChecked;n=qn(t.value!=null?t.value:n),e._wrapperState={initialChecked:r,initialValue:n,controlled:t.type==="checkbox"||t.type==="radio"?t.checked!=null:t.value!=null}}function tp(e,t){t=t.checked,t!=null&&gd(e,"checked",t,!1)}function dl(e,t){tp(e,t);var n=qn(t.value),r=t.type;if(n!=null)r==="number"?(n===0&&e.value===""||e.value!=n)&&(e.value=""+n):e.value!==""+n&&(e.value=""+n);else if(r==="submit"||r==="reset"){e.removeAttribute("value");return}t.hasOwnProperty("value")?cl(e,t.type,n):t.hasOwnProperty("defaultValue")&&cl(e,t.type,qn(t.defaultValue)),t.checked==null&&t.defaultChecked!=null&&(e.defaultChecked=!!t.defaultChecked)}function Cc(e,t,n){if(t.hasOwnProperty("value")||t.hasOwnProperty("defaultValue")){var r=t.type;if(!(r!=="submit"&&r!=="reset"||t.value!==void 0&&t.value!==null))return;t=""+e._wrapperState.initialValue,n||t===e.value||(e.value=t),e.defaultValue=t}n=e.name,n!==""&&(e.name=""),e.defaultChecked=!!e._wrapperState.initialChecked,n!==""&&(e.name=n)}function cl(e,t,n){(t!=="number"||gi(e.ownerDocument)!==e)&&(n==null?e.defaultValue=""+e._wrapperState.initialValue:e.defaultValue!==""+n&&(e.defaultValue=""+n))}var Ia=Array.isArray;function Jr(e,t,n,r){if(e=e.options,t){t={};for(var a=0;a<n.length;a++)t["$"+n[a]]=!0;for(n=0;n<e.length;n++)a=t.hasOwnProperty("$"+e[n].value),e[n].selected!==a&&(e[n].selected=a),a&&r&&(e[n].defaultSelected=!0)}else{for(n=""+qn(n),t=null,a=0;a<e.length;a++){if(e[a].value===n){e[a].selected=!0,r&&(e[a].defaultSelected=!0);return}t!==null||e[a].disabled||(t=e[a])}t!==null&&(t.selected=!0)}}function hl(e,t){if(t.dangerouslySetInnerHTML!=null)throw Error(N(91));return ye({},t,{value:void 0,defaultValue:void 0,children:""+e._wrapperState.initialValue})}function Rc(e,t){var n=t.value;if(n==null){if(n=t.children,t=t.defaultValue,n!=null){if(t!=null)throw Error(N(92));if(Ia(n)){if(1<n.length)throw Error(N(93));n=n[0]}t=n}t==null&&(t=""),n=t}e._wrapperState={initialValue:qn(n)}}function np(e,t){var n=qn(t.value),r=qn(t.defaultValue);n!=null&&(n=""+n,n!==e.value&&(e.value=n),t.defaultValue==null&&e.defaultValue!==n&&(e.defaultValue=n)),r!=null&&(e.defaultValue=""+r)}function _c(e){var t=e.textContent;t===e._wrapperState.initialValue&&t!==""&&t!==null&&(e.value=t)}function rp(e){switch(e){case"svg":return"http://www.w3.org/2000/svg";case"math":return"http://www.w3.org/1998/Math/MathML";default:return"http://www.w3.org/1999/xhtml"}}function ul(e,t){return e==null||e==="http://www.w3.org/1999/xhtml"?rp(t):e==="http://www.w3.org/2000/svg"&&t==="foreignObject"?"http://www.w3.org/1999/xhtml":e}var Lo,ap=function(e){return typeof MSApp<"u"&&MSApp.execUnsafeLocalFunction?function(t,n,r,a){MSApp.execUnsafeLocalFunction(function(){return e(t,n,r,a)})}:e}(function(e,t){if(e.namespaceURI!=="http://www.w3.org/2000/svg"||"innerHTML"in e)e.innerHTML=t;else{for(Lo=Lo||document.createElement("div"),Lo.innerHTML="<svg>"+t.valueOf().toString()+"</svg>",t=Lo.firstChild;e.firstChild;)e.removeChild(e.firstChild);for(;t.firstChild;)e.appendChild(t.firstChild)}});function to(e,t){if(t){var n=e.firstChild;if(n&&n===e.lastChild&&n.nodeType===3){n.nodeValue=t;return}}e.textContent=t}var Ba={animationIterationCount:!0,aspectRatio:!0,borderImageOutset:!0,borderImageSlice:!0,borderImageWidth:!0,boxFlex:!0,boxFlexGroup:!0,boxOrdinalGroup:!0,columnCount:!0,columns:!0,flex:!0,flexGrow:!0,flexPositive:!0,flexShrink:!0,flexNegative:!0,flexOrder:!0,gridArea:!0,gridRow:!0,gridRowEnd:!0,gridRowSpan:!0,gridRowStart:!0,gridColumn:!0,gridColumnEnd:!0,gridColumnSpan:!0,gridColumnStart:!0,fontWeight:!0,lineClamp:!0,lineHeight:!0,opacity:!0,order:!0,orphans:!0,tabSize:!0,widows:!0,zIndex:!0,zoom:!0,fillOpacity:!0,floodOpacity:!0,stopOpacity:!0,strokeDasharray:!0,strokeDashoffset:!0,strokeMiterlimit:!0,strokeOpacity:!0,strokeWidth:!0},bm=["Webkit","ms","Moz","O"];Object.keys(Ba).forEach(function(e){bm.forEach(function(t){t=t+e.charAt(0).toUpperCase()+e.substring(1),Ba[t]=Ba[e]})});function op(e,t,n){return t==null||typeof t=="boolean"||t===""?"":n||typeof t!="number"||t===0||Ba.hasOwnProperty(e)&&Ba[e]?(""+t).trim():t+"px"}function ip(e,t){e=e.style;for(var n in t)if(t.hasOwnProperty(n)){var r=n.indexOf("--")===0,a=op(n,t[n],r);n==="float"&&(n="cssFloat"),r?e.setProperty(n,a):e[n]=a}}var km=ye({menuitem:!0},{area:!0,base:!0,br:!0,col:!0,embed:!0,hr:!0,img:!0,input:!0,keygen:!0,link:!0,meta:!0,param:!0,source:!0,track:!0,wbr:!0});function pl(e,t){if(t){if(km[e]&&(t.children!=null||t.dangerouslySetInnerHTML!=null))throw Error(N(137,e));if(t.dangerouslySetInnerHTML!=null){if(t.children!=null)throw Error(N(60));if(typeof t.dangerouslySetInnerHTML!="object"||!("__html"in t.dangerouslySetInnerHTML))throw Error(N(61))}if(t.style!=null&&typeof t.style!="object")throw Error(N(62))}}function fl(e,t){if(e.indexOf("-")===-1)return typeof t.is=="string";switch(e){case"annotation-xml":case"color-profile":case"font-face":case"font-face-src":case"font-face-uri":case"font-face-format":case"font-face-name":case"missing-glyph":return!1;default:return!0}}var ml=null;function yd(e){return e=e.target||e.srcElement||window,e.correspondingUseElement&&(e=e.correspondingUseElement),e.nodeType===3?e.parentNode:e}var gl=null,ea=null,ta=null;function Nc(e){if(e=So(e)){if(typeof gl!="function")throw Error(N(280));var t=e.stateNode;t&&(t=Yi(t),gl(e.stateNode,e.type,t))}}function sp(e){ea?ta?ta.push(e):ta=[e]:ea=e}function lp(){if(ea){var e=ea,t=ta;if(ta=ea=null,Nc(e),t)for(e=0;e<t.length;e++)Nc(t[e])}}function dp(e,t){return e(t)}function cp(){}var vs=!1;function hp(e,t,n){if(vs)return e(t,n);vs=!0;try{return dp(e,t,n)}finally{vs=!1,(ea!==null||ta!==null)&&(cp(),lp())}}function no(e,t){var n=e.stateNode;if(n===null)return null;var r=Yi(n);if(r===null)return null;n=r[t];e:switch(t){case"onClick":case"onClickCapture":case"onDoubleClick":case"onDoubleClickCapture":case"onMouseDown":case"onMouseDownCapture":case"onMouseMove":case"onMouseMoveCapture":case"onMouseUp":case"onMouseUpCapture":case"onMouseEnter":(r=!r.disabled)||(e=e.type,r=!(e==="button"||e==="input"||e==="select"||e==="textarea")),e=!r;break e;default:e=!1}if(e)return null;if(n&&typeof n!="function")throw Error(N(231,t,typeof n));return n}var vl=!1;if(Tn)try{var xa={};Object.defineProperty(xa,"passive",{get:function(){vl=!0}}),window.addEventListener("test",xa,xa),window.removeEventListener("test",xa,xa)}catch{vl=!1}function Em(e,t,n,r,a,o,i,l,d){var u=Array.prototype.slice.call(arguments,3);try{t.apply(n,u)}catch(g){this.onError(g)}}var Wa=!1,vi=null,xi=!1,xl=null,Sm={onError:function(e){Wa=!0,vi=e}};function Tm(e,t,n,r,a,o,i,l,d){Wa=!1,vi=null,Em.apply(Sm,arguments)}function Cm(e,t,n,r,a,o,i,l,d){if(Tm.apply(this,arguments),Wa){if(Wa){var u=vi;Wa=!1,vi=null}else throw Error(N(198));xi||(xi=!0,xl=u)}}function kr(e){var t=e,n=e;if(e.alternate)for(;t.return;)t=t.return;else{e=t;do t=e,t.flags&4098&&(n=t.return),e=t.return;while(e)}return t.tag===3?n:null}function up(e){if(e.tag===13){var t=e.memoizedState;if(t===null&&(e=e.alternate,e!==null&&(t=e.memoizedState)),t!==null)return t.dehydrated}return null}function Ac(e){if(kr(e)!==e)throw Error(N(188))}function Rm(e){var t=e.alternate;if(!t){if(t=kr(e),t===null)throw Error(N(188));return t!==e?null:e}for(var n=e,r=t;;){var a=n.return;if(a===null)break;var o=a.alternate;if(o===null){if(r=a.return,r!==null){n=r;continue}break}if(a.child===o.child){for(o=a.child;o;){if(o===n)return Ac(a),e;if(o===r)return Ac(a),t;o=o.sibling}throw Error(N(188))}if(n.return!==r.return)n=a,r=o;else{for(var i=!1,l=a.child;l;){if(l===n){i=!0,n=a,r=o;break}if(l===r){i=!0,r=a,n=o;break}l=l.sibling}if(!i){for(l=o.child;l;){if(l===n){i=!0,n=o,r=a;break}if(l===r){i=!0,r=o,n=a;break}l=l.sibling}if(!i)throw Error(N(189))}}if(n.alternate!==r)throw Error(N(190))}if(n.tag!==3)throw Error(N(188));return n.stateNode.current===n?e:t}function pp(e){return e=Rm(e),e!==null?fp(e):null}function fp(e){if(e.tag===5||e.tag===6)return e;for(e=e.child;e!==null;){var t=fp(e);if(t!==null)return t;e=e.sibling}return null}var mp=Ct.unstable_scheduleCallback,Lc=Ct.unstable_cancelCallback,_m=Ct.unstable_shouldYield,Nm=Ct.unstable_requestPaint,Se=Ct.unstable_now,Am=Ct.unstable_getCurrentPriorityLevel,bd=Ct.unstable_ImmediatePriority,gp=Ct.unstable_UserBlockingPriority,wi=Ct.unstable_NormalPriority,Lm=Ct.unstable_LowPriority,vp=Ct.unstable_IdlePriority,Vi=null,hn=null;function Pm(e){if(hn&&typeof hn.onCommitFiberRoot=="function")try{hn.onCommitFiberRoot(Vi,e,void 0,(e.current.flags&128)===128)}catch{}}var Jt=Math.clz32?Math.clz32:Mm,Om=Math.log,Im=Math.LN2;function Mm(e){return e>>>=0,e===0?32:31-(Om(e)/Im|0)|0}var Po=64,Oo=4194304;function Ma(e){switch(e&-e){case 1:return 1;case 2:return 2;case 4:return 4;case 8:return 8;case 16:return 16;case 32:return 32;case 64:case 128:case 256:case 512:case 1024:case 2048:case 4096:case 8192:case 16384:case 32768:case 65536:case 131072:case 262144:case 524288:case 1048576:case 2097152:return e&4194240;case 4194304:case 8388608:case 16777216:case 33554432:case 67108864:return e&130023424;case 134217728:return 134217728;case 268435456:return 268435456;case 536870912:return 536870912;case 1073741824:return 1073741824;default:return e}}function yi(e,t){var n=e.pendingLanes;if(n===0)return 0;var r=0,a=e.suspendedLanes,o=e.pingedLanes,i=n&268435455;if(i!==0){var l=i&~a;l!==0?r=Ma(l):(o&=i,o!==0&&(r=Ma(o)))}else i=n&~a,i!==0?r=Ma(i):o!==0&&(r=Ma(o));if(r===0)return 0;if(t!==0&&t!==r&&!(t&a)&&(a=r&-r,o=t&-t,a>=o||a===16&&(o&4194240)!==0))return t;if(r&4&&(r|=n&16),t=e.entangledLanes,t!==0)for(e=e.entanglements,t&=r;0<t;)n=31-Jt(t),a=1<<n,r|=e[n],t&=~a;return r}function Dm(e,t){switch(e){case 1:case 2:case 4:return t+250;case 8:case 16:case 32:case 64:case 128:case 256:case 512:case 1024:case 2048:case 4096:case 8192:case 16384:case 32768:case 65536:case 131072:case 262144:case 524288:case 1048576:case 2097152:return t+5e3;case 4194304:case 8388608:case 16777216:case 33554432:case 67108864:return-1;case 134217728:case 268435456:case 536870912:case 1073741824:return-1;default:return-1}}function $m(e,t){for(var n=e.suspendedLanes,r=e.pingedLanes,a=e.expirationTimes,o=e.pendingLanes;0<o;){var i=31-Jt(o),l=1<<i,d=a[i];d===-1?(!(l&n)||l&r)&&(a[i]=Dm(l,t)):d<=t&&(e.expiredLanes|=l),o&=~l}}function wl(e){return e=e.pendingLanes&-1073741825,e!==0?e:e&1073741824?1073741824:0}function xp(){var e=Po;return Po<<=1,!(Po&4194240)&&(Po=64),e}function xs(e){for(var t=[],n=0;31>n;n++)t.push(e);return t}function ko(e,t,n){e.pendingLanes|=t,t!==536870912&&(e.suspendedLanes=0,e.pingedLanes=0),e=e.eventTimes,t=31-Jt(t),e[t]=n}function Hm(e,t){var n=e.pendingLanes&~t;e.pendingLanes=t,e.suspendedLanes=0,e.pingedLanes=0,e.expiredLanes&=t,e.mutableReadLanes&=t,e.entangledLanes&=t,t=e.entanglements;var r=e.eventTimes;for(e=e.expirationTimes;0<n;){var a=31-Jt(n),o=1<<a;t[a]=0,r[a]=-1,e[a]=-1,n&=~o}}function kd(e,t){var n=e.entangledLanes|=t;for(e=e.entanglements;n;){var r=31-Jt(n),a=1<<r;a&t|e[r]&t&&(e[r]|=t),n&=~a}}var re=0;function wp(e){return e&=-e,1<e?4<e?e&268435455?16:536870912:4:1}var yp,Ed,bp,kp,Ep,yl=!1,Io=[],Wn=null,Un=null,Vn=null,ro=new Map,ao=new Map,jn=[],jm="mousedown mouseup touchcancel touchend touchstart auxclick dblclick pointercancel pointerdown pointerup dragend dragstart drop compositionend compositionstart keydown keypress keyup input textInput copy cut paste click change contextmenu reset submit".split(" ");function Pc(e,t){switch(e){case"focusin":case"focusout":Wn=null;break;case"dragenter":case"dragleave":Un=null;break;case"mouseover":case"mouseout":Vn=null;break;case"pointerover":case"pointerout":ro.delete(t.pointerId);break;case"gotpointercapture":case"lostpointercapture":ao.delete(t.pointerId)}}function wa(e,t,n,r,a,o){return e===null||e.nativeEvent!==o?(e={blockedOn:t,domEventName:n,eventSystemFlags:r,nativeEvent:o,targetContainers:[a]},t!==null&&(t=So(t),t!==null&&Ed(t)),e):(e.eventSystemFlags|=r,t=e.targetContainers,a!==null&&t.indexOf(a)===-1&&t.push(a),e)}function zm(e,t,n,r,a){switch(t){case"focusin":return Wn=wa(Wn,e,t,n,r,a),!0;case"dragenter":return Un=wa(Un,e,t,n,r,a),!0;case"mouseover":return Vn=wa(Vn,e,t,n,r,a),!0;case"pointerover":var o=a.pointerId;return ro.set(o,wa(ro.get(o)||null,e,t,n,r,a)),!0;case"gotpointercapture":return o=a.pointerId,ao.set(o,wa(ao.get(o)||null,e,t,n,r,a)),!0}return!1}function Sp(e){var t=cr(e.target);if(t!==null){var n=kr(t);if(n!==null){if(t=n.tag,t===13){if(t=up(n),t!==null){e.blockedOn=t,Ep(e.priority,function(){bp(n)});return}}else if(t===3&&n.stateNode.current.memoizedState.isDehydrated){e.blockedOn=n.tag===3?n.stateNode.containerInfo:null;return}}}e.blockedOn=null}function ti(e){if(e.blockedOn!==null)return!1;for(var t=e.targetContainers;0<t.length;){var n=bl(e.domEventName,e.eventSystemFlags,t[0],e.nativeEvent);if(n===null){n=e.nativeEvent;var r=new n.constructor(n.type,n);ml=r,n.target.dispatchEvent(r),ml=null}else return t=So(n),t!==null&&Ed(t),e.blockedOn=n,!1;t.shift()}return!0}function Oc(e,t,n){ti(e)&&n.delete(t)}function Fm(){yl=!1,Wn!==null&&ti(Wn)&&(Wn=null),Un!==null&&ti(Un)&&(Un=null),Vn!==null&&ti(Vn)&&(Vn=null),ro.forEach(Oc),ao.forEach(Oc)}function ya(e,t){e.blockedOn===t&&(e.blockedOn=null,yl||(yl=!0,Ct.unstable_scheduleCallback(Ct.unstable_NormalPriority,Fm)))}function oo(e){function t(a){return ya(a,e)}if(0<Io.length){ya(Io[0],e);for(var n=1;n<Io.length;n++){var r=Io[n];r.blockedOn===e&&(r.blockedOn=null)}}for(Wn!==null&&ya(Wn,e),Un!==null&&ya(Un,e),Vn!==null&&ya(Vn,e),ro.forEach(t),ao.forEach(t),n=0;n<jn.length;n++)r=jn[n],r.blockedOn===e&&(r.blockedOn=null);for(;0<jn.length&&(n=jn[0],n.blockedOn===null);)Sp(n),n.blockedOn===null&&jn.shift()}var na=An.ReactCurrentBatchConfig,bi=!0;function Bm(e,t,n,r){var a=re,o=na.transition;na.transition=null;try{re=1,Sd(e,t,n,r)}finally{re=a,na.transition=o}}function Wm(e,t,n,r){var a=re,o=na.transition;na.transition=null;try{re=4,Sd(e,t,n,r)}finally{re=a,na.transition=o}}function Sd(e,t,n,r){if(bi){var a=bl(e,t,n,r);if(a===null)_s(e,t,r,ki,n),Pc(e,r);else if(zm(a,e,t,n,r))r.stopPropagation();else if(Pc(e,r),t&4&&-1<jm.indexOf(e)){for(;a!==null;){var o=So(a);if(o!==null&&yp(o),o=bl(e,t,n,r),o===null&&_s(e,t,r,ki,n),o===a)break;a=o}a!==null&&r.stopPropagation()}else _s(e,t,r,null,n)}}var ki=null;function bl(e,t,n,r){if(ki=null,e=yd(r),e=cr(e),e!==null)if(t=kr(e),t===null)e=null;else if(n=t.tag,n===13){if(e=up(t),e!==null)return e;e=null}else if(n===3){if(t.stateNode.current.memoizedState.isDehydrated)return t.tag===3?t.stateNode.containerInfo:null;e=null}else t!==e&&(e=null);return ki=e,null}function Tp(e){switch(e){case"cancel":case"click":case"close":case"contextmenu":case"copy":case"cut":case"auxclick":case"dblclick":case"dragend":case"dragstart":case"drop":case"focusin":case"focusout":case"input":case"invalid":case"keydown":case"keypress":case"keyup":case"mousedown":case"mouseup":case"paste":case"pause":case"play":case"pointercancel":case"pointerdown":case"pointerup":case"ratechange":case"reset":case"resize":case"seeked":case"submit":case"touchcancel":case"touchend":case"touchstart":case"volumechange":case"change":case"selectionchange":case"textInput":case"compositionstart":case"compositionend":case"compositionupdate":case"beforeblur":case"afterblur":case"beforeinput":case"blur":case"fullscreenchange":case"focus":case"hashchange":case"popstate":case"select":case"selectstart":return 1;case"drag":case"dragenter":case"dragexit":case"dragleave":case"dragover":case"mousemove":case"mouseout":case"mouseover":case"pointermove":case"pointerout":case"pointerover":case"scroll":case"toggle":case"touchmove":case"wheel":case"mouseenter":case"mouseleave":case"pointerenter":case"pointerleave":return 4;case"message":switch(Am()){case bd:return 1;case gp:return 4;case wi:case Lm:return 16;case vp:return 536870912;default:return 16}default:return 16}}var Fn=null,Td=null,ni=null;function Cp(){if(ni)return ni;var e,t=Td,n=t.length,r,a="value"in Fn?Fn.value:Fn.textContent,o=a.length;for(e=0;e<n&&t[e]===a[e];e++);var i=n-e;for(r=1;r<=i&&t[n-r]===a[o-r];r++);return ni=a.slice(e,1<r?1-r:void 0)}function ri(e){var t=e.keyCode;return"charCode"in e?(e=e.charCode,e===0&&t===13&&(e=13)):e=t,e===10&&(e=13),32<=e||e===13?e:0}function Mo(){return!0}function Ic(){return!1}function _t(e){function t(n,r,a,o,i){this._reactName=n,this._targetInst=a,this.type=r,this.nativeEvent=o,this.target=i,this.currentTarget=null;for(var l in e)e.hasOwnProperty(l)&&(n=e[l],this[l]=n?n(o):o[l]);return this.isDefaultPrevented=(o.defaultPrevented!=null?o.defaultPrevented:o.returnValue===!1)?Mo:Ic,this.isPropagationStopped=Ic,this}return ye(t.prototype,{preventDefault:function(){this.defaultPrevented=!0;var n=this.nativeEvent;n&&(n.preventDefault?n.preventDefault():typeof n.returnValue!="unknown"&&(n.returnValue=!1),this.isDefaultPrevented=Mo)},stopPropagation:function(){var n=this.nativeEvent;n&&(n.stopPropagation?n.stopPropagation():typeof n.cancelBubble!="unknown"&&(n.cancelBubble=!0),this.isPropagationStopped=Mo)},persist:function(){},isPersistent:Mo}),t}var ma={eventPhase:0,bubbles:0,cancelable:0,timeStamp:function(e){return e.timeStamp||Date.now()},defaultPrevented:0,isTrusted:0},Cd=_t(ma),Eo=ye({},ma,{view:0,detail:0}),Um=_t(Eo),ws,ys,ba,Gi=ye({},Eo,{screenX:0,screenY:0,clientX:0,clientY:0,pageX:0,pageY:0,ctrlKey:0,shiftKey:0,altKey:0,metaKey:0,getModifierState:Rd,button:0,buttons:0,relatedTarget:function(e){return e.relatedTarget===void 0?e.fromElement===e.srcElement?e.toElement:e.fromElement:e.relatedTarget},movementX:function(e){return"movementX"in e?e.movementX:(e!==ba&&(ba&&e.type==="mousemove"?(ws=e.screenX-ba.screenX,ys=e.screenY-ba.screenY):ys=ws=0,ba=e),ws)},movementY:function(e){return"movementY"in e?e.movementY:ys}}),Mc=_t(Gi),Vm=ye({},Gi,{dataTransfer:0}),Gm=_t(Vm),Km=ye({},Eo,{relatedTarget:0}),bs=_t(Km),Xm=ye({},ma,{animationName:0,elapsedTime:0,pseudoElement:0}),Ym=_t(Xm),Qm=ye({},ma,{clipboardData:function(e){return"clipboardData"in e?e.clipboardData:window.clipboardData}}),qm=_t(Qm),Zm=ye({},ma,{data:0}),Dc=_t(Zm),Jm={Esc:"Escape",Spacebar:" ",Left:"ArrowLeft",Up:"ArrowUp",Right:"ArrowRight",Down:"ArrowDown",Del:"Delete",Win:"OS",Menu:"ContextMenu",Apps:"ContextMenu",Scroll:"ScrollLock",MozPrintableKey:"Unidentified"},eg={8:"Backspace",9:"Tab",12:"Clear",13:"Enter",16:"Shift",17:"Control",18:"Alt",19:"Pause",20:"CapsLock",27:"Escape",32:" ",33:"PageUp",34:"PageDown",35:"End",36:"Home",37:"ArrowLeft",38:"ArrowUp",39:"ArrowRight",40:"ArrowDown",45:"Insert",46:"Delete",112:"F1",113:"F2",114:"F3",115:"F4",116:"F5",117:"F6",118:"F7",119:"F8",120:"F9",121:"F10",122:"F11",123:"F12",144:"NumLock",145:"ScrollLock",224:"Meta"},tg={Alt:"altKey",Control:"ctrlKey",Meta:"metaKey",Shift:"shiftKey"};function ng(e){var t=this.nativeEvent;return t.getModifierState?t.getModifierState(e):(e=tg[e])?!!t[e]:!1}function Rd(){return ng}var rg=ye({},Eo,{key:function(e){if(e.key){var t=Jm[e.key]||e.key;if(t!=="Unidentified")return t}return e.type==="keypress"?(e=ri(e),e===13?"Enter":String.fromCharCode(e)):e.type==="keydown"||e.type==="keyup"?eg[e.keyCode]||"Unidentified":""},code:0,location:0,ctrlKey:0,shiftKey:0,altKey:0,metaKey:0,repeat:0,locale:0,getModifierState:Rd,charCode:function(e){return e.type==="keypress"?ri(e):0},keyCode:function(e){return e.type==="keydown"||e.type==="keyup"?e.keyCode:0},which:function(e){return e.type==="keypress"?ri(e):e.type==="keydown"||e.type==="keyup"?e.keyCode:0}}),ag=_t(rg),og=ye({},Gi,{pointerId:0,width:0,height:0,pressure:0,tangentialPressure:0,tiltX:0,tiltY:0,twist:0,pointerType:0,isPrimary:0}),$c=_t(og),ig=ye({},Eo,{touches:0,targetTouches:0,changedTouches:0,altKey:0,metaKey:0,ctrlKey:0,shiftKey:0,getModifierState:Rd}),sg=_t(ig),lg=ye({},ma,{propertyName:0,elapsedTime:0,pseudoElement:0}),dg=_t(lg),cg=ye({},Gi,{deltaX:function(e){return"deltaX"in e?e.deltaX:"wheelDeltaX"in e?-e.wheelDeltaX:0},deltaY:function(e){return"deltaY"in e?e.deltaY:"wheelDeltaY"in e?-e.wheelDeltaY:"wheelDelta"in e?-e.wheelDelta:0},deltaZ:0,deltaMode:0}),hg=_t(cg),ug=[9,13,27,32],_d=Tn&&"CompositionEvent"in window,Ua=null;Tn&&"documentMode"in document&&(Ua=document.documentMode);var pg=Tn&&"TextEvent"in window&&!Ua,Rp=Tn&&(!_d||Ua&&8<Ua&&11>=Ua),Hc=" ",jc=!1;function _p(e,t){switch(e){case"keyup":return ug.indexOf(t.keyCode)!==-1;case"keydown":return t.keyCode!==229;case"keypress":case"mousedown":case"focusout":return!0;default:return!1}}function Np(e){return e=e.detail,typeof e=="object"&&"data"in e?e.data:null}var Br=!1;function fg(e,t){switch(e){case"compositionend":return Np(t);case"keypress":return t.which!==32?null:(jc=!0,Hc);case"textInput":return e=t.data,e===Hc&&jc?null:e;default:return null}}function mg(e,t){if(Br)return e==="compositionend"||!_d&&_p(e,t)?(e=Cp(),ni=Td=Fn=null,Br=!1,e):null;switch(e){case"paste":return null;case"keypress":if(!(t.ctrlKey||t.altKey||t.metaKey)||t.ctrlKey&&t.altKey){if(t.char&&1<t.char.length)return t.char;if(t.which)return String.fromCharCode(t.which)}return null;case"compositionend":return Rp&&t.locale!=="ko"?null:t.data;default:return null}}var gg={color:!0,date:!0,datetime:!0,"datetime-local":!0,email:!0,month:!0,number:!0,password:!0,range:!0,search:!0,tel:!0,text:!0,time:!0,url:!0,week:!0};function zc(e){var t=e&&e.nodeName&&e.nodeName.toLowerCase();return t==="input"?!!gg[e.type]:t==="textarea"}function Ap(e,t,n,r){sp(r),t=Ei(t,"onChange"),0<t.length&&(n=new Cd("onChange","change",null,n,r),e.push({event:n,listeners:t}))}var Va=null,io=null;function vg(e){Fp(e,0)}function Ki(e){var t=Vr(e);if(ep(t))return e}function xg(e,t){if(e==="change")return t}var Lp=!1;if(Tn){var ks;if(Tn){var Es="oninput"in document;if(!Es){var Fc=document.createElement("div");Fc.setAttribute("oninput","return;"),Es=typeof Fc.oninput=="function"}ks=Es}else ks=!1;Lp=ks&&(!document.documentMode||9<document.documentMode)}function Bc(){Va&&(Va.detachEvent("onpropertychange",Pp),io=Va=null)}function Pp(e){if(e.propertyName==="value"&&Ki(io)){var t=[];Ap(t,io,e,yd(e)),hp(vg,t)}}function wg(e,t,n){e==="focusin"?(Bc(),Va=t,io=n,Va.attachEvent("onpropertychange",Pp)):e==="focusout"&&Bc()}function yg(e){if(e==="selectionchange"||e==="keyup"||e==="keydown")return Ki(io)}function bg(e,t){if(e==="click")return Ki(t)}function kg(e,t){if(e==="input"||e==="change")return Ki(t)}function Eg(e,t){return e===t&&(e!==0||1/e===1/t)||e!==e&&t!==t}var tn=typeof Object.is=="function"?Object.is:Eg;function so(e,t){if(tn(e,t))return!0;if(typeof e!="object"||e===null||typeof t!="object"||t===null)return!1;var n=Object.keys(e),r=Object.keys(t);if(n.length!==r.length)return!1;for(r=0;r<n.length;r++){var a=n[r];if(!rl.call(t,a)||!tn(e[a],t[a]))return!1}return!0}function Wc(e){for(;e&&e.firstChild;)e=e.firstChild;return e}function Uc(e,t){var n=Wc(e);e=0;for(var r;n;){if(n.nodeType===3){if(r=e+n.textContent.length,e<=t&&r>=t)return{node:n,offset:t-e};e=r}e:{for(;n;){if(n.nextSibling){n=n.nextSibling;break e}n=n.parentNode}n=void 0}n=Wc(n)}}function Op(e,t){return e&&t?e===t?!0:e&&e.nodeType===3?!1:t&&t.nodeType===3?Op(e,t.parentNode):"contains"in e?e.contains(t):e.compareDocumentPosition?!!(e.compareDocumentPosition(t)&16):!1:!1}function Ip(){for(var e=window,t=gi();t instanceof e.HTMLIFrameElement;){try{var n=typeof t.contentWindow.location.href=="string"}catch{n=!1}if(n)e=t.contentWindow;else break;t=gi(e.document)}return t}function Nd(e){var t=e&&e.nodeName&&e.nodeName.toLowerCase();return t&&(t==="input"&&(e.type==="text"||e.type==="search"||e.type==="tel"||e.type==="url"||e.type==="password")||t==="textarea"||e.contentEditable==="true")}function Sg(e){var t=Ip(),n=e.focusedElem,r=e.selectionRange;if(t!==n&&n&&n.ownerDocument&&Op(n.ownerDocument.documentElement,n)){if(r!==null&&Nd(n)){if(t=r.start,e=r.end,e===void 0&&(e=t),"selectionStart"in n)n.selectionStart=t,n.selectionEnd=Math.min(e,n.value.length);else if(e=(t=n.ownerDocument||document)&&t.defaultView||window,e.getSelection){e=e.getSelection();var a=n.textContent.length,o=Math.min(r.start,a);r=r.end===void 0?o:Math.min(r.end,a),!e.extend&&o>r&&(a=r,r=o,o=a),a=Uc(n,o);var i=Uc(n,r);a&&i&&(e.rangeCount!==1||e.anchorNode!==a.node||e.anchorOffset!==a.offset||e.focusNode!==i.node||e.focusOffset!==i.offset)&&(t=t.createRange(),t.setStart(a.node,a.offset),e.removeAllRanges(),o>r?(e.addRange(t),e.extend(i.node,i.offset)):(t.setEnd(i.node,i.offset),e.addRange(t)))}}for(t=[],e=n;e=e.parentNode;)e.nodeType===1&&t.push({element:e,left:e.scrollLeft,top:e.scrollTop});for(typeof n.focus=="function"&&n.focus(),n=0;n<t.length;n++)e=t[n],e.element.scrollLeft=e.left,e.element.scrollTop=e.top}}var Tg=Tn&&"documentMode"in document&&11>=document.documentMode,Wr=null,kl=null,Ga=null,El=!1;function Vc(e,t,n){var r=n.window===n?n.document:n.nodeType===9?n:n.ownerDocument;El||Wr==null||Wr!==gi(r)||(r=Wr,"selectionStart"in r&&Nd(r)?r={start:r.selectionStart,end:r.selectionEnd}:(r=(r.ownerDocument&&r.ownerDocument.defaultView||window).getSelection(),r={anchorNode:r.anchorNode,anchorOffset:r.anchorOffset,focusNode:r.focusNode,focusOffset:r.focusOffset}),Ga&&so(Ga,r)||(Ga=r,r=Ei(kl,"onSelect"),0<r.length&&(t=new Cd("onSelect","select",null,t,n),e.push({event:t,listeners:r}),t.target=Wr)))}function Do(e,t){var n={};return n[e.toLowerCase()]=t.toLowerCase(),n["Webkit"+e]="webkit"+t,n["Moz"+e]="moz"+t,n}var Ur={animationend:Do("Animation","AnimationEnd"),animationiteration:Do("Animation","AnimationIteration"),animationstart:Do("Animation","AnimationStart"),transitionend:Do("Transition","TransitionEnd")},Ss={},Mp={};Tn&&(Mp=document.createElement("div").style,"AnimationEvent"in window||(delete Ur.animationend.animation,delete Ur.animationiteration.animation,delete Ur.animationstart.animation),"TransitionEvent"in window||delete Ur.transitionend.transition);function Xi(e){if(Ss[e])return Ss[e];if(!Ur[e])return e;var t=Ur[e],n;for(n in t)if(t.hasOwnProperty(n)&&n in Mp)return Ss[e]=t[n];return e}var Dp=Xi("animationend"),$p=Xi("animationiteration"),Hp=Xi("animationstart"),jp=Xi("transitionend"),zp=new Map,Gc="abort auxClick cancel canPlay canPlayThrough click close contextMenu copy cut drag dragEnd dragEnter dragExit dragLeave dragOver dragStart drop durationChange emptied encrypted ended error gotPointerCapture input invalid keyDown keyPress keyUp load loadedData loadedMetadata loadStart lostPointerCapture mouseDown mouseMove mouseOut mouseOver mouseUp paste pause play playing pointerCancel pointerDown pointerMove pointerOut pointerOver pointerUp progress rateChange reset resize seeked seeking stalled submit suspend timeUpdate touchCancel touchEnd touchStart volumeChange scroll toggle touchMove waiting wheel".split(" ");function er(e,t){zp.set(e,t),br(t,[e])}for(var Ts=0;Ts<Gc.length;Ts++){var Cs=Gc[Ts],Cg=Cs.toLowerCase(),Rg=Cs[0].toUpperCase()+Cs.slice(1);er(Cg,"on"+Rg)}er(Dp,"onAnimationEnd");er($p,"onAnimationIteration");er(Hp,"onAnimationStart");er("dblclick","onDoubleClick");er("focusin","onFocus");er("focusout","onBlur");er(jp,"onTransitionEnd");sa("onMouseEnter",["mouseout","mouseover"]);sa("onMouseLeave",["mouseout","mouseover"]);sa("onPointerEnter",["pointerout","pointerover"]);sa("onPointerLeave",["pointerout","pointerover"]);br("onChange","change click focusin focusout input keydown keyup selectionchange".split(" "));br("onSelect","focusout contextmenu dragend focusin keydown keyup mousedown mouseup selectionchange".split(" "));br("onBeforeInput",["compositionend","keypress","textInput","paste"]);br("onCompositionEnd","compositionend focusout keydown keypress keyup mousedown".split(" "));br("onCompositionStart","compositionstart focusout keydown keypress keyup mousedown".split(" "));br("onCompositionUpdate","compositionupdate focusout keydown keypress keyup mousedown".split(" "));var Da="abort canplay canplaythrough durationchange emptied encrypted ended error loadeddata loadedmetadata loadstart pause play playing progress ratechange resize seeked seeking stalled suspend timeupdate volumechange waiting".split(" "),_g=new Set("cancel close invalid load scroll toggle".split(" ").concat(Da));function Kc(e,t,n){var r=e.type||"unknown-event";e.currentTarget=n,Cm(r,t,void 0,e),e.currentTarget=null}function Fp(e,t){t=(t&4)!==0;for(var n=0;n<e.length;n++){var r=e[n],a=r.event;r=r.listeners;e:{var o=void 0;if(t)for(var i=r.length-1;0<=i;i--){var l=r[i],d=l.instance,u=l.currentTarget;if(l=l.listener,d!==o&&a.isPropagationStopped())break e;Kc(a,l,u),o=d}else for(i=0;i<r.length;i++){if(l=r[i],d=l.instance,u=l.currentTarget,l=l.listener,d!==o&&a.isPropagationStopped())break e;Kc(a,l,u),o=d}}}if(xi)throw e=xl,xi=!1,xl=null,e}function he(e,t){var n=t[_l];n===void 0&&(n=t[_l]=new Set);var r=e+"__bubble";n.has(r)||(Bp(t,e,2,!1),n.add(r))}function Rs(e,t,n){var r=0;t&&(r|=4),Bp(n,e,r,t)}var $o="_reactListening"+Math.random().toString(36).slice(2);function lo(e){if(!e[$o]){e[$o]=!0,Yu.forEach(function(n){n!=="selectionchange"&&(_g.has(n)||Rs(n,!1,e),Rs(n,!0,e))});var t=e.nodeType===9?e:e.ownerDocument;t===null||t[$o]||(t[$o]=!0,Rs("selectionchange",!1,t))}}function Bp(e,t,n,r){switch(Tp(t)){case 1:var a=Bm;break;case 4:a=Wm;break;default:a=Sd}n=a.bind(null,t,n,e),a=void 0,!vl||t!=="touchstart"&&t!=="touchmove"&&t!=="wheel"||(a=!0),r?a!==void 0?e.addEventListener(t,n,{capture:!0,passive:a}):e.addEventListener(t,n,!0):a!==void 0?e.addEventListener(t,n,{passive:a}):e.addEventListener(t,n,!1)}function _s(e,t,n,r,a){var o=r;if(!(t&1)&&!(t&2)&&r!==null)e:for(;;){if(r===null)return;var i=r.tag;if(i===3||i===4){var l=r.stateNode.containerInfo;if(l===a||l.nodeType===8&&l.parentNode===a)break;if(i===4)for(i=r.return;i!==null;){var d=i.tag;if((d===3||d===4)&&(d=i.stateNode.containerInfo,d===a||d.nodeType===8&&d.parentNode===a))return;i=i.return}for(;l!==null;){if(i=cr(l),i===null)return;if(d=i.tag,d===5||d===6){r=o=i;continue e}l=l.parentNode}}r=r.return}hp(function(){var u=o,g=yd(n),x=[];e:{var w=zp.get(e);if(w!==void 0){var E=Cd,R=e;switch(e){case"keypress":if(ri(n)===0)break e;case"keydown":case"keyup":E=ag;break;case"focusin":R="focus",E=bs;break;case"focusout":R="blur",E=bs;break;case"beforeblur":case"afterblur":E=bs;break;case"click":if(n.button===2)break e;case"auxclick":case"dblclick":case"mousedown":case"mousemove":case"mouseup":case"mouseout":case"mouseover":case"contextmenu":E=Mc;break;case"drag":case"dragend":case"dragenter":case"dragexit":case"dragleave":case"dragover":case"dragstart":case"drop":E=Gm;break;case"touchcancel":case"touchend":case"touchmove":case"touchstart":E=sg;break;case Dp:case $p:case Hp:E=Ym;break;case jp:E=dg;break;case"scroll":E=Um;break;case"wheel":E=hg;break;case"copy":case"cut":case"paste":E=qm;break;case"gotpointercapture":case"lostpointercapture":case"pointercancel":case"pointerdown":case"pointermove":case"pointerout":case"pointerover":case"pointerup":E=$c}var C=(t&4)!==0,j=!C&&e==="scroll",h=C?w!==null?w+"Capture":null:w;C=[];for(var p=u,f;p!==null;){f=p;var m=f.stateNode;if(f.tag===5&&m!==null&&(f=m,h!==null&&(m=no(p,h),m!=null&&C.push(co(p,m,f)))),j)break;p=p.return}0<C.length&&(w=new E(w,R,null,n,g),x.push({event:w,listeners:C}))}}if(!(t&7)){e:{if(w=e==="mouseover"||e==="pointerover",E=e==="mouseout"||e==="pointerout",w&&n!==ml&&(R=n.relatedTarget||n.fromElement)&&(cr(R)||R[Cn]))break e;if((E||w)&&(w=g.window===g?g:(w=g.ownerDocument)?w.defaultView||w.parentWindow:window,E?(R=n.relatedTarget||n.toElement,E=u,R=R?cr(R):null,R!==null&&(j=kr(R),R!==j||R.tag!==5&&R.tag!==6)&&(R=null)):(E=null,R=u),E!==R)){if(C=Mc,m="onMouseLeave",h="onMouseEnter",p="mouse",(e==="pointerout"||e==="pointerover")&&(C=$c,m="onPointerLeave",h="onPointerEnter",p="pointer"),j=E==null?w:Vr(E),f=R==null?w:Vr(R),w=new C(m,p+"leave",E,n,g),w.target=j,w.relatedTarget=f,m=null,cr(g)===u&&(C=new C(h,p+"enter",R,n,g),C.target=f,C.relatedTarget=j,m=C),j=m,E&&R)t:{for(C=E,h=R,p=0,f=C;f;f=Sr(f))p++;for(f=0,m=h;m;m=Sr(m))f++;for(;0<p-f;)C=Sr(C),p--;for(;0<f-p;)h=Sr(h),f--;for(;p--;){if(C===h||h!==null&&C===h.alternate)break t;C=Sr(C),h=Sr(h)}C=null}else C=null;E!==null&&Xc(x,w,E,C,!1),R!==null&&j!==null&&Xc(x,j,R,C,!0)}}e:{if(w=u?Vr(u):window,E=w.nodeName&&w.nodeName.toLowerCase(),E==="select"||E==="input"&&w.type==="file")var y=xg;else if(zc(w))if(Lp)y=kg;else{y=yg;var s=wg}else(E=w.nodeName)&&E.toLowerCase()==="input"&&(w.type==="checkbox"||w.type==="radio")&&(y=bg);if(y&&(y=y(e,u))){Ap(x,y,n,g);break e}s&&s(e,w,u),e==="focusout"&&(s=w._wrapperState)&&s.controlled&&w.type==="number"&&cl(w,"number",w.value)}switch(s=u?Vr(u):window,e){case"focusin":(zc(s)||s.contentEditable==="true")&&(Wr=s,kl=u,Ga=null);break;case"focusout":Ga=kl=Wr=null;break;case"mousedown":El=!0;break;case"contextmenu":case"mouseup":case"dragend":El=!1,Vc(x,n,g);break;case"selectionchange":if(Tg)break;case"keydown":case"keyup":Vc(x,n,g)}var T;if(_d)e:{switch(e){case"compositionstart":var A="onCompositionStart";break e;case"compositionend":A="onCompositionEnd";break e;case"compositionupdate":A="onCompositionUpdate";break e}A=void 0}else Br?_p(e,n)&&(A="onCompositionEnd"):e==="keydown"&&n.keyCode===229&&(A="onCompositionStart");A&&(Rp&&n.locale!=="ko"&&(Br||A!=="onCompositionStart"?A==="onCompositionEnd"&&Br&&(T=Cp()):(Fn=g,Td="value"in Fn?Fn.value:Fn.textContent,Br=!0)),s=Ei(u,A),0<s.length&&(A=new Dc(A,e,null,n,g),x.push({event:A,listeners:s}),T?A.data=T:(T=Np(n),T!==null&&(A.data=T)))),(T=pg?fg(e,n):mg(e,n))&&(u=Ei(u,"onBeforeInput"),0<u.length&&(g=new Dc("onBeforeInput","beforeinput",null,n,g),x.push({event:g,listeners:u}),g.data=T))}Fp(x,t)})}function co(e,t,n){return{instance:e,listener:t,currentTarget:n}}function Ei(e,t){for(var n=t+"Capture",r=[];e!==null;){var a=e,o=a.stateNode;a.tag===5&&o!==null&&(a=o,o=no(e,n),o!=null&&r.unshift(co(e,o,a)),o=no(e,t),o!=null&&r.push(co(e,o,a))),e=e.return}return r}function Sr(e){if(e===null)return null;do e=e.return;while(e&&e.tag!==5);return e||null}function Xc(e,t,n,r,a){for(var o=t._reactName,i=[];n!==null&&n!==r;){var l=n,d=l.alternate,u=l.stateNode;if(d!==null&&d===r)break;l.tag===5&&u!==null&&(l=u,a?(d=no(n,o),d!=null&&i.unshift(co(n,d,l))):a||(d=no(n,o),d!=null&&i.push(co(n,d,l)))),n=n.return}i.length!==0&&e.push({event:t,listeners:i})}var Ng=/\r\n?/g,Ag=/\u0000|\uFFFD/g;function Yc(e){return(typeof e=="string"?e:""+e).replace(Ng,`
`).replace(Ag,"")}function Ho(e,t,n){if(t=Yc(t),Yc(e)!==t&&n)throw Error(N(425))}function Si(){}var Sl=null,Tl=null;function Cl(e,t){return e==="textarea"||e==="noscript"||typeof t.children=="string"||typeof t.children=="number"||typeof t.dangerouslySetInnerHTML=="object"&&t.dangerouslySetInnerHTML!==null&&t.dangerouslySetInnerHTML.__html!=null}var Rl=typeof setTimeout=="function"?setTimeout:void 0,Lg=typeof clearTimeout=="function"?clearTimeout:void 0,Qc=typeof Promise=="function"?Promise:void 0,Pg=typeof queueMicrotask=="function"?queueMicrotask:typeof Qc<"u"?function(e){return Qc.resolve(null).then(e).catch(Og)}:Rl;function Og(e){setTimeout(function(){throw e})}function Ns(e,t){var n=t,r=0;do{var a=n.nextSibling;if(e.removeChild(n),a&&a.nodeType===8)if(n=a.data,n==="/$"){if(r===0){e.removeChild(a),oo(t);return}r--}else n!=="$"&&n!=="$?"&&n!=="$!"||r++;n=a}while(n);oo(t)}function Gn(e){for(;e!=null;e=e.nextSibling){var t=e.nodeType;if(t===1||t===3)break;if(t===8){if(t=e.data,t==="$"||t==="$!"||t==="$?")break;if(t==="/$")return null}}return e}function qc(e){e=e.previousSibling;for(var t=0;e;){if(e.nodeType===8){var n=e.data;if(n==="$"||n==="$!"||n==="$?"){if(t===0)return e;t--}else n==="/$"&&t++}e=e.previousSibling}return null}var ga=Math.random().toString(36).slice(2),cn="__reactFiber$"+ga,ho="__reactProps$"+ga,Cn="__reactContainer$"+ga,_l="__reactEvents$"+ga,Ig="__reactListeners$"+ga,Mg="__reactHandles$"+ga;function cr(e){var t=e[cn];if(t)return t;for(var n=e.parentNode;n;){if(t=n[Cn]||n[cn]){if(n=t.alternate,t.child!==null||n!==null&&n.child!==null)for(e=qc(e);e!==null;){if(n=e[cn])return n;e=qc(e)}return t}e=n,n=e.parentNode}return null}function So(e){return e=e[cn]||e[Cn],!e||e.tag!==5&&e.tag!==6&&e.tag!==13&&e.tag!==3?null:e}function Vr(e){if(e.tag===5||e.tag===6)return e.stateNode;throw Error(N(33))}function Yi(e){return e[ho]||null}var Nl=[],Gr=-1;function tr(e){return{current:e}}function ue(e){0>Gr||(e.current=Nl[Gr],Nl[Gr]=null,Gr--)}function ce(e,t){Gr++,Nl[Gr]=e.current,e.current=t}var Zn={},Qe=tr(Zn),pt=tr(!1),gr=Zn;function la(e,t){var n=e.type.contextTypes;if(!n)return Zn;var r=e.stateNode;if(r&&r.__reactInternalMemoizedUnmaskedChildContext===t)return r.__reactInternalMemoizedMaskedChildContext;var a={},o;for(o in n)a[o]=t[o];return r&&(e=e.stateNode,e.__reactInternalMemoizedUnmaskedChildContext=t,e.__reactInternalMemoizedMaskedChildContext=a),a}function ft(e){return e=e.childContextTypes,e!=null}function Ti(){ue(pt),ue(Qe)}function Zc(e,t,n){if(Qe.current!==Zn)throw Error(N(168));ce(Qe,t),ce(pt,n)}function Wp(e,t,n){var r=e.stateNode;if(t=t.childContextTypes,typeof r.getChildContext!="function")return n;r=r.getChildContext();for(var a in r)if(!(a in t))throw Error(N(108,wm(e)||"Unknown",a));return ye({},n,r)}function Ci(e){return e=(e=e.stateNode)&&e.__reactInternalMemoizedMergedChildContext||Zn,gr=Qe.current,ce(Qe,e),ce(pt,pt.current),!0}function Jc(e,t,n){var r=e.stateNode;if(!r)throw Error(N(169));n?(e=Wp(e,t,gr),r.__reactInternalMemoizedMergedChildContext=e,ue(pt),ue(Qe),ce(Qe,e)):ue(pt),ce(pt,n)}var xn=null,Qi=!1,As=!1;function Up(e){xn===null?xn=[e]:xn.push(e)}function Dg(e){Qi=!0,Up(e)}function nr(){if(!As&&xn!==null){As=!0;var e=0,t=re;try{var n=xn;for(re=1;e<n.length;e++){var r=n[e];do r=r(!0);while(r!==null)}xn=null,Qi=!1}catch(a){throw xn!==null&&(xn=xn.slice(e+1)),mp(bd,nr),a}finally{re=t,As=!1}}return null}var Kr=[],Xr=0,Ri=null,_i=0,Pt=[],Ot=0,vr=null,kn=1,En="";function sr(e,t){Kr[Xr++]=_i,Kr[Xr++]=Ri,Ri=e,_i=t}function Vp(e,t,n){Pt[Ot++]=kn,Pt[Ot++]=En,Pt[Ot++]=vr,vr=e;var r=kn;e=En;var a=32-Jt(r)-1;r&=~(1<<a),n+=1;var o=32-Jt(t)+a;if(30<o){var i=a-a%5;o=(r&(1<<i)-1).toString(32),r>>=i,a-=i,kn=1<<32-Jt(t)+a|n<<a|r,En=o+e}else kn=1<<o|n<<a|r,En=e}function Ad(e){e.return!==null&&(sr(e,1),Vp(e,1,0))}function Ld(e){for(;e===Ri;)Ri=Kr[--Xr],Kr[Xr]=null,_i=Kr[--Xr],Kr[Xr]=null;for(;e===vr;)vr=Pt[--Ot],Pt[Ot]=null,En=Pt[--Ot],Pt[Ot]=null,kn=Pt[--Ot],Pt[Ot]=null}var Tt=null,St=null,fe=!1,Yt=null;function Gp(e,t){var n=Dt(5,null,null,0);n.elementType="DELETED",n.stateNode=t,n.return=e,t=e.deletions,t===null?(e.deletions=[n],e.flags|=16):t.push(n)}function eh(e,t){switch(e.tag){case 5:var n=e.type;return t=t.nodeType!==1||n.toLowerCase()!==t.nodeName.toLowerCase()?null:t,t!==null?(e.stateNode=t,Tt=e,St=Gn(t.firstChild),!0):!1;case 6:return t=e.pendingProps===""||t.nodeType!==3?null:t,t!==null?(e.stateNode=t,Tt=e,St=null,!0):!1;case 13:return t=t.nodeType!==8?null:t,t!==null?(n=vr!==null?{id:kn,overflow:En}:null,e.memoizedState={dehydrated:t,treeContext:n,retryLane:1073741824},n=Dt(18,null,null,0),n.stateNode=t,n.return=e,e.child=n,Tt=e,St=null,!0):!1;default:return!1}}function Al(e){return(e.mode&1)!==0&&(e.flags&128)===0}function Ll(e){if(fe){var t=St;if(t){var n=t;if(!eh(e,t)){if(Al(e))throw Error(N(418));t=Gn(n.nextSibling);var r=Tt;t&&eh(e,t)?Gp(r,n):(e.flags=e.flags&-4097|2,fe=!1,Tt=e)}}else{if(Al(e))throw Error(N(418));e.flags=e.flags&-4097|2,fe=!1,Tt=e}}}function th(e){for(e=e.return;e!==null&&e.tag!==5&&e.tag!==3&&e.tag!==13;)e=e.return;Tt=e}function jo(e){if(e!==Tt)return!1;if(!fe)return th(e),fe=!0,!1;var t;if((t=e.tag!==3)&&!(t=e.tag!==5)&&(t=e.type,t=t!=="head"&&t!=="body"&&!Cl(e.type,e.memoizedProps)),t&&(t=St)){if(Al(e))throw Kp(),Error(N(418));for(;t;)Gp(e,t),t=Gn(t.nextSibling)}if(th(e),e.tag===13){if(e=e.memoizedState,e=e!==null?e.dehydrated:null,!e)throw Error(N(317));e:{for(e=e.nextSibling,t=0;e;){if(e.nodeType===8){var n=e.data;if(n==="/$"){if(t===0){St=Gn(e.nextSibling);break e}t--}else n!=="$"&&n!=="$!"&&n!=="$?"||t++}e=e.nextSibling}St=null}}else St=Tt?Gn(e.stateNode.nextSibling):null;return!0}function Kp(){for(var e=St;e;)e=Gn(e.nextSibling)}function da(){St=Tt=null,fe=!1}function Pd(e){Yt===null?Yt=[e]:Yt.push(e)}var $g=An.ReactCurrentBatchConfig;function ka(e,t,n){if(e=n.ref,e!==null&&typeof e!="function"&&typeof e!="object"){if(n._owner){if(n=n._owner,n){if(n.tag!==1)throw Error(N(309));var r=n.stateNode}if(!r)throw Error(N(147,e));var a=r,o=""+e;return t!==null&&t.ref!==null&&typeof t.ref=="function"&&t.ref._stringRef===o?t.ref:(t=function(i){var l=a.refs;i===null?delete l[o]:l[o]=i},t._stringRef=o,t)}if(typeof e!="string")throw Error(N(284));if(!n._owner)throw Error(N(290,e))}return e}function zo(e,t){throw e=Object.prototype.toString.call(t),Error(N(31,e==="[object Object]"?"object with keys {"+Object.keys(t).join(", ")+"}":e))}function nh(e){var t=e._init;return t(e._payload)}function Xp(e){function t(h,p){if(e){var f=h.deletions;f===null?(h.deletions=[p],h.flags|=16):f.push(p)}}function n(h,p){if(!e)return null;for(;p!==null;)t(h,p),p=p.sibling;return null}function r(h,p){for(h=new Map;p!==null;)p.key!==null?h.set(p.key,p):h.set(p.index,p),p=p.sibling;return h}function a(h,p){return h=Qn(h,p),h.index=0,h.sibling=null,h}function o(h,p,f){return h.index=f,e?(f=h.alternate,f!==null?(f=f.index,f<p?(h.flags|=2,p):f):(h.flags|=2,p)):(h.flags|=1048576,p)}function i(h){return e&&h.alternate===null&&(h.flags|=2),h}function l(h,p,f,m){return p===null||p.tag!==6?(p=$s(f,h.mode,m),p.return=h,p):(p=a(p,f),p.return=h,p)}function d(h,p,f,m){var y=f.type;return y===Fr?g(h,p,f.props.children,m,f.key):p!==null&&(p.elementType===y||typeof y=="object"&&y!==null&&y.$$typeof===Dn&&nh(y)===p.type)?(m=a(p,f.props),m.ref=ka(h,p,f),m.return=h,m):(m=ci(f.type,f.key,f.props,null,h.mode,m),m.ref=ka(h,p,f),m.return=h,m)}function u(h,p,f,m){return p===null||p.tag!==4||p.stateNode.containerInfo!==f.containerInfo||p.stateNode.implementation!==f.implementation?(p=Hs(f,h.mode,m),p.return=h,p):(p=a(p,f.children||[]),p.return=h,p)}function g(h,p,f,m,y){return p===null||p.tag!==7?(p=fr(f,h.mode,m,y),p.return=h,p):(p=a(p,f),p.return=h,p)}function x(h,p,f){if(typeof p=="string"&&p!==""||typeof p=="number")return p=$s(""+p,h.mode,f),p.return=h,p;if(typeof p=="object"&&p!==null){switch(p.$$typeof){case No:return f=ci(p.type,p.key,p.props,null,h.mode,f),f.ref=ka(h,null,p),f.return=h,f;case zr:return p=Hs(p,h.mode,f),p.return=h,p;case Dn:var m=p._init;return x(h,m(p._payload),f)}if(Ia(p)||va(p))return p=fr(p,h.mode,f,null),p.return=h,p;zo(h,p)}return null}function w(h,p,f,m){var y=p!==null?p.key:null;if(typeof f=="string"&&f!==""||typeof f=="number")return y!==null?null:l(h,p,""+f,m);if(typeof f=="object"&&f!==null){switch(f.$$typeof){case No:return f.key===y?d(h,p,f,m):null;case zr:return f.key===y?u(h,p,f,m):null;case Dn:return y=f._init,w(h,p,y(f._payload),m)}if(Ia(f)||va(f))return y!==null?null:g(h,p,f,m,null);zo(h,f)}return null}function E(h,p,f,m,y){if(typeof m=="string"&&m!==""||typeof m=="number")return h=h.get(f)||null,l(p,h,""+m,y);if(typeof m=="object"&&m!==null){switch(m.$$typeof){case No:return h=h.get(m.key===null?f:m.key)||null,d(p,h,m,y);case zr:return h=h.get(m.key===null?f:m.key)||null,u(p,h,m,y);case Dn:var s=m._init;return E(h,p,f,s(m._payload),y)}if(Ia(m)||va(m))return h=h.get(f)||null,g(p,h,m,y,null);zo(p,m)}return null}function R(h,p,f,m){for(var y=null,s=null,T=p,A=p=0,$=null;T!==null&&A<f.length;A++){T.index>A?($=T,T=null):$=T.sibling;var O=w(h,T,f[A],m);if(O===null){T===null&&(T=$);break}e&&T&&O.alternate===null&&t(h,T),p=o(O,p,A),s===null?y=O:s.sibling=O,s=O,T=$}if(A===f.length)return n(h,T),fe&&sr(h,A),y;if(T===null){for(;A<f.length;A++)T=x(h,f[A],m),T!==null&&(p=o(T,p,A),s===null?y=T:s.sibling=T,s=T);return fe&&sr(h,A),y}for(T=r(h,T);A<f.length;A++)$=E(T,h,A,f[A],m),$!==null&&(e&&$.alternate!==null&&T.delete($.key===null?A:$.key),p=o($,p,A),s===null?y=$:s.sibling=$,s=$);return e&&T.forEach(function(W){return t(h,W)}),fe&&sr(h,A),y}function C(h,p,f,m){var y=va(f);if(typeof y!="function")throw Error(N(150));if(f=y.call(f),f==null)throw Error(N(151));for(var s=y=null,T=p,A=p=0,$=null,O=f.next();T!==null&&!O.done;A++,O=f.next()){T.index>A?($=T,T=null):$=T.sibling;var W=w(h,T,O.value,m);if(W===null){T===null&&(T=$);break}e&&T&&W.alternate===null&&t(h,T),p=o(W,p,A),s===null?y=W:s.sibling=W,s=W,T=$}if(O.done)return n(h,T),fe&&sr(h,A),y;if(T===null){for(;!O.done;A++,O=f.next())O=x(h,O.value,m),O!==null&&(p=o(O,p,A),s===null?y=O:s.sibling=O,s=O);return fe&&sr(h,A),y}for(T=r(h,T);!O.done;A++,O=f.next())O=E(T,h,A,O.value,m),O!==null&&(e&&O.alternate!==null&&T.delete(O.key===null?A:O.key),p=o(O,p,A),s===null?y=O:s.sibling=O,s=O);return e&&T.forEach(function(be){return t(h,be)}),fe&&sr(h,A),y}function j(h,p,f,m){if(typeof f=="object"&&f!==null&&f.type===Fr&&f.key===null&&(f=f.props.children),typeof f=="object"&&f!==null){switch(f.$$typeof){case No:e:{for(var y=f.key,s=p;s!==null;){if(s.key===y){if(y=f.type,y===Fr){if(s.tag===7){n(h,s.sibling),p=a(s,f.props.children),p.return=h,h=p;break e}}else if(s.elementType===y||typeof y=="object"&&y!==null&&y.$$typeof===Dn&&nh(y)===s.type){n(h,s.sibling),p=a(s,f.props),p.ref=ka(h,s,f),p.return=h,h=p;break e}n(h,s);break}else t(h,s);s=s.sibling}f.type===Fr?(p=fr(f.props.children,h.mode,m,f.key),p.return=h,h=p):(m=ci(f.type,f.key,f.props,null,h.mode,m),m.ref=ka(h,p,f),m.return=h,h=m)}return i(h);case zr:e:{for(s=f.key;p!==null;){if(p.key===s)if(p.tag===4&&p.stateNode.containerInfo===f.containerInfo&&p.stateNode.implementation===f.implementation){n(h,p.sibling),p=a(p,f.children||[]),p.return=h,h=p;break e}else{n(h,p);break}else t(h,p);p=p.sibling}p=Hs(f,h.mode,m),p.return=h,h=p}return i(h);case Dn:return s=f._init,j(h,p,s(f._payload),m)}if(Ia(f))return R(h,p,f,m);if(va(f))return C(h,p,f,m);zo(h,f)}return typeof f=="string"&&f!==""||typeof f=="number"?(f=""+f,p!==null&&p.tag===6?(n(h,p.sibling),p=a(p,f),p.return=h,h=p):(n(h,p),p=$s(f,h.mode,m),p.return=h,h=p),i(h)):n(h,p)}return j}var ca=Xp(!0),Yp=Xp(!1),Ni=tr(null),Ai=null,Yr=null,Od=null;function Id(){Od=Yr=Ai=null}function Md(e){var t=Ni.current;ue(Ni),e._currentValue=t}function Pl(e,t,n){for(;e!==null;){var r=e.alternate;if((e.childLanes&t)!==t?(e.childLanes|=t,r!==null&&(r.childLanes|=t)):r!==null&&(r.childLanes&t)!==t&&(r.childLanes|=t),e===n)break;e=e.return}}function ra(e,t){Ai=e,Od=Yr=null,e=e.dependencies,e!==null&&e.firstContext!==null&&(e.lanes&t&&(ut=!0),e.firstContext=null)}function Ht(e){var t=e._currentValue;if(Od!==e)if(e={context:e,memoizedValue:t,next:null},Yr===null){if(Ai===null)throw Error(N(308));Yr=e,Ai.dependencies={lanes:0,firstContext:e}}else Yr=Yr.next=e;return t}var hr=null;function Dd(e){hr===null?hr=[e]:hr.push(e)}function Qp(e,t,n,r){var a=t.interleaved;return a===null?(n.next=n,Dd(t)):(n.next=a.next,a.next=n),t.interleaved=n,Rn(e,r)}function Rn(e,t){e.lanes|=t;var n=e.alternate;for(n!==null&&(n.lanes|=t),n=e,e=e.return;e!==null;)e.childLanes|=t,n=e.alternate,n!==null&&(n.childLanes|=t),n=e,e=e.return;return n.tag===3?n.stateNode:null}var $n=!1;function $d(e){e.updateQueue={baseState:e.memoizedState,firstBaseUpdate:null,lastBaseUpdate:null,shared:{pending:null,interleaved:null,lanes:0},effects:null}}function qp(e,t){e=e.updateQueue,t.updateQueue===e&&(t.updateQueue={baseState:e.baseState,firstBaseUpdate:e.firstBaseUpdate,lastBaseUpdate:e.lastBaseUpdate,shared:e.shared,effects:e.effects})}function Sn(e,t){return{eventTime:e,lane:t,tag:0,payload:null,callback:null,next:null}}function Kn(e,t,n){var r=e.updateQueue;if(r===null)return null;if(r=r.shared,te&2){var a=r.pending;return a===null?t.next=t:(t.next=a.next,a.next=t),r.pending=t,Rn(e,n)}return a=r.interleaved,a===null?(t.next=t,Dd(r)):(t.next=a.next,a.next=t),r.interleaved=t,Rn(e,n)}function ai(e,t,n){if(t=t.updateQueue,t!==null&&(t=t.shared,(n&4194240)!==0)){var r=t.lanes;r&=e.pendingLanes,n|=r,t.lanes=n,kd(e,n)}}function rh(e,t){var n=e.updateQueue,r=e.alternate;if(r!==null&&(r=r.updateQueue,n===r)){var a=null,o=null;if(n=n.firstBaseUpdate,n!==null){do{var i={eventTime:n.eventTime,lane:n.lane,tag:n.tag,payload:n.payload,callback:n.callback,next:null};o===null?a=o=i:o=o.next=i,n=n.next}while(n!==null);o===null?a=o=t:o=o.next=t}else a=o=t;n={baseState:r.baseState,firstBaseUpdate:a,lastBaseUpdate:o,shared:r.shared,effects:r.effects},e.updateQueue=n;return}e=n.lastBaseUpdate,e===null?n.firstBaseUpdate=t:e.next=t,n.lastBaseUpdate=t}function Li(e,t,n,r){var a=e.updateQueue;$n=!1;var o=a.firstBaseUpdate,i=a.lastBaseUpdate,l=a.shared.pending;if(l!==null){a.shared.pending=null;var d=l,u=d.next;d.next=null,i===null?o=u:i.next=u,i=d;var g=e.alternate;g!==null&&(g=g.updateQueue,l=g.lastBaseUpdate,l!==i&&(l===null?g.firstBaseUpdate=u:l.next=u,g.lastBaseUpdate=d))}if(o!==null){var x=a.baseState;i=0,g=u=d=null,l=o;do{var w=l.lane,E=l.eventTime;if((r&w)===w){g!==null&&(g=g.next={eventTime:E,lane:0,tag:l.tag,payload:l.payload,callback:l.callback,next:null});e:{var R=e,C=l;switch(w=t,E=n,C.tag){case 1:if(R=C.payload,typeof R=="function"){x=R.call(E,x,w);break e}x=R;break e;case 3:R.flags=R.flags&-65537|128;case 0:if(R=C.payload,w=typeof R=="function"?R.call(E,x,w):R,w==null)break e;x=ye({},x,w);break e;case 2:$n=!0}}l.callback!==null&&l.lane!==0&&(e.flags|=64,w=a.effects,w===null?a.effects=[l]:w.push(l))}else E={eventTime:E,lane:w,tag:l.tag,payload:l.payload,callback:l.callback,next:null},g===null?(u=g=E,d=x):g=g.next=E,i|=w;if(l=l.next,l===null){if(l=a.shared.pending,l===null)break;w=l,l=w.next,w.next=null,a.lastBaseUpdate=w,a.shared.pending=null}}while(!0);if(g===null&&(d=x),a.baseState=d,a.firstBaseUpdate=u,a.lastBaseUpdate=g,t=a.shared.interleaved,t!==null){a=t;do i|=a.lane,a=a.next;while(a!==t)}else o===null&&(a.shared.lanes=0);wr|=i,e.lanes=i,e.memoizedState=x}}function ah(e,t,n){if(e=t.effects,t.effects=null,e!==null)for(t=0;t<e.length;t++){var r=e[t],a=r.callback;if(a!==null){if(r.callback=null,r=n,typeof a!="function")throw Error(N(191,a));a.call(r)}}}var To={},un=tr(To),uo=tr(To),po=tr(To);function ur(e){if(e===To)throw Error(N(174));return e}function Hd(e,t){switch(ce(po,t),ce(uo,e),ce(un,To),e=t.nodeType,e){case 9:case 11:t=(t=t.documentElement)?t.namespaceURI:ul(null,"");break;default:e=e===8?t.parentNode:t,t=e.namespaceURI||null,e=e.tagName,t=ul(t,e)}ue(un),ce(un,t)}function ha(){ue(un),ue(uo),ue(po)}function Zp(e){ur(po.current);var t=ur(un.current),n=ul(t,e.type);t!==n&&(ce(uo,e),ce(un,n))}function jd(e){uo.current===e&&(ue(un),ue(uo))}var xe=tr(0);function Pi(e){for(var t=e;t!==null;){if(t.tag===13){var n=t.memoizedState;if(n!==null&&(n=n.dehydrated,n===null||n.data==="$?"||n.data==="$!"))return t}else if(t.tag===19&&t.memoizedProps.revealOrder!==void 0){if(t.flags&128)return t}else if(t.child!==null){t.child.return=t,t=t.child;continue}if(t===e)break;for(;t.sibling===null;){if(t.return===null||t.return===e)return null;t=t.return}t.sibling.return=t.return,t=t.sibling}return null}var Ls=[];function zd(){for(var e=0;e<Ls.length;e++)Ls[e]._workInProgressVersionPrimary=null;Ls.length=0}var oi=An.ReactCurrentDispatcher,Ps=An.ReactCurrentBatchConfig,xr=0,we=null,Pe=null,Me=null,Oi=!1,Ka=!1,fo=0,Hg=0;function Ke(){throw Error(N(321))}function Fd(e,t){if(t===null)return!1;for(var n=0;n<t.length&&n<e.length;n++)if(!tn(e[n],t[n]))return!1;return!0}function Bd(e,t,n,r,a,o){if(xr=o,we=t,t.memoizedState=null,t.updateQueue=null,t.lanes=0,oi.current=e===null||e.memoizedState===null?Bg:Wg,e=n(r,a),Ka){o=0;do{if(Ka=!1,fo=0,25<=o)throw Error(N(301));o+=1,Me=Pe=null,t.updateQueue=null,oi.current=Ug,e=n(r,a)}while(Ka)}if(oi.current=Ii,t=Pe!==null&&Pe.next!==null,xr=0,Me=Pe=we=null,Oi=!1,t)throw Error(N(300));return e}function Wd(){var e=fo!==0;return fo=0,e}function dn(){var e={memoizedState:null,baseState:null,baseQueue:null,queue:null,next:null};return Me===null?we.memoizedState=Me=e:Me=Me.next=e,Me}function jt(){if(Pe===null){var e=we.alternate;e=e!==null?e.memoizedState:null}else e=Pe.next;var t=Me===null?we.memoizedState:Me.next;if(t!==null)Me=t,Pe=e;else{if(e===null)throw Error(N(310));Pe=e,e={memoizedState:Pe.memoizedState,baseState:Pe.baseState,baseQueue:Pe.baseQueue,queue:Pe.queue,next:null},Me===null?we.memoizedState=Me=e:Me=Me.next=e}return Me}function mo(e,t){return typeof t=="function"?t(e):t}function Os(e){var t=jt(),n=t.queue;if(n===null)throw Error(N(311));n.lastRenderedReducer=e;var r=Pe,a=r.baseQueue,o=n.pending;if(o!==null){if(a!==null){var i=a.next;a.next=o.next,o.next=i}r.baseQueue=a=o,n.pending=null}if(a!==null){o=a.next,r=r.baseState;var l=i=null,d=null,u=o;do{var g=u.lane;if((xr&g)===g)d!==null&&(d=d.next={lane:0,action:u.action,hasEagerState:u.hasEagerState,eagerState:u.eagerState,next:null}),r=u.hasEagerState?u.eagerState:e(r,u.action);else{var x={lane:g,action:u.action,hasEagerState:u.hasEagerState,eagerState:u.eagerState,next:null};d===null?(l=d=x,i=r):d=d.next=x,we.lanes|=g,wr|=g}u=u.next}while(u!==null&&u!==o);d===null?i=r:d.next=l,tn(r,t.memoizedState)||(ut=!0),t.memoizedState=r,t.baseState=i,t.baseQueue=d,n.lastRenderedState=r}if(e=n.interleaved,e!==null){a=e;do o=a.lane,we.lanes|=o,wr|=o,a=a.next;while(a!==e)}else a===null&&(n.lanes=0);return[t.memoizedState,n.dispatch]}function Is(e){var t=jt(),n=t.queue;if(n===null)throw Error(N(311));n.lastRenderedReducer=e;var r=n.dispatch,a=n.pending,o=t.memoizedState;if(a!==null){n.pending=null;var i=a=a.next;do o=e(o,i.action),i=i.next;while(i!==a);tn(o,t.memoizedState)||(ut=!0),t.memoizedState=o,t.baseQueue===null&&(t.baseState=o),n.lastRenderedState=o}return[o,r]}function Jp(){}function ef(e,t){var n=we,r=jt(),a=t(),o=!tn(r.memoizedState,a);if(o&&(r.memoizedState=a,ut=!0),r=r.queue,Ud(rf.bind(null,n,r,e),[e]),r.getSnapshot!==t||o||Me!==null&&Me.memoizedState.tag&1){if(n.flags|=2048,go(9,nf.bind(null,n,r,a,t),void 0,null),$e===null)throw Error(N(349));xr&30||tf(n,t,a)}return a}function tf(e,t,n){e.flags|=16384,e={getSnapshot:t,value:n},t=we.updateQueue,t===null?(t={lastEffect:null,stores:null},we.updateQueue=t,t.stores=[e]):(n=t.stores,n===null?t.stores=[e]:n.push(e))}function nf(e,t,n,r){t.value=n,t.getSnapshot=r,af(t)&&of(e)}function rf(e,t,n){return n(function(){af(t)&&of(e)})}function af(e){var t=e.getSnapshot;e=e.value;try{var n=t();return!tn(e,n)}catch{return!0}}function of(e){var t=Rn(e,1);t!==null&&en(t,e,1,-1)}function oh(e){var t=dn();return typeof e=="function"&&(e=e()),t.memoizedState=t.baseState=e,e={pending:null,interleaved:null,lanes:0,dispatch:null,lastRenderedReducer:mo,lastRenderedState:e},t.queue=e,e=e.dispatch=Fg.bind(null,we,e),[t.memoizedState,e]}function go(e,t,n,r){return e={tag:e,create:t,destroy:n,deps:r,next:null},t=we.updateQueue,t===null?(t={lastEffect:null,stores:null},we.updateQueue=t,t.lastEffect=e.next=e):(n=t.lastEffect,n===null?t.lastEffect=e.next=e:(r=n.next,n.next=e,e.next=r,t.lastEffect=e)),e}function sf(){return jt().memoizedState}function ii(e,t,n,r){var a=dn();we.flags|=e,a.memoizedState=go(1|t,n,void 0,r===void 0?null:r)}function qi(e,t,n,r){var a=jt();r=r===void 0?null:r;var o=void 0;if(Pe!==null){var i=Pe.memoizedState;if(o=i.destroy,r!==null&&Fd(r,i.deps)){a.memoizedState=go(t,n,o,r);return}}we.flags|=e,a.memoizedState=go(1|t,n,o,r)}function ih(e,t){return ii(8390656,8,e,t)}function Ud(e,t){return qi(2048,8,e,t)}function lf(e,t){return qi(4,2,e,t)}function df(e,t){return qi(4,4,e,t)}function cf(e,t){if(typeof t=="function")return e=e(),t(e),function(){t(null)};if(t!=null)return e=e(),t.current=e,function(){t.current=null}}function hf(e,t,n){return n=n!=null?n.concat([e]):null,qi(4,4,cf.bind(null,t,e),n)}function Vd(){}function uf(e,t){var n=jt();t=t===void 0?null:t;var r=n.memoizedState;return r!==null&&t!==null&&Fd(t,r[1])?r[0]:(n.memoizedState=[e,t],e)}function pf(e,t){var n=jt();t=t===void 0?null:t;var r=n.memoizedState;return r!==null&&t!==null&&Fd(t,r[1])?r[0]:(e=e(),n.memoizedState=[e,t],e)}function ff(e,t,n){return xr&21?(tn(n,t)||(n=xp(),we.lanes|=n,wr|=n,e.baseState=!0),t):(e.baseState&&(e.baseState=!1,ut=!0),e.memoizedState=n)}function jg(e,t){var n=re;re=n!==0&&4>n?n:4,e(!0);var r=Ps.transition;Ps.transition={};try{e(!1),t()}finally{re=n,Ps.transition=r}}function mf(){return jt().memoizedState}function zg(e,t,n){var r=Yn(e);if(n={lane:r,action:n,hasEagerState:!1,eagerState:null,next:null},gf(e))vf(t,n);else if(n=Qp(e,t,n,r),n!==null){var a=et();en(n,e,r,a),xf(n,t,r)}}function Fg(e,t,n){var r=Yn(e),a={lane:r,action:n,hasEagerState:!1,eagerState:null,next:null};if(gf(e))vf(t,a);else{var o=e.alternate;if(e.lanes===0&&(o===null||o.lanes===0)&&(o=t.lastRenderedReducer,o!==null))try{var i=t.lastRenderedState,l=o(i,n);if(a.hasEagerState=!0,a.eagerState=l,tn(l,i)){var d=t.interleaved;d===null?(a.next=a,Dd(t)):(a.next=d.next,d.next=a),t.interleaved=a;return}}catch{}finally{}n=Qp(e,t,a,r),n!==null&&(a=et(),en(n,e,r,a),xf(n,t,r))}}function gf(e){var t=e.alternate;return e===we||t!==null&&t===we}function vf(e,t){Ka=Oi=!0;var n=e.pending;n===null?t.next=t:(t.next=n.next,n.next=t),e.pending=t}function xf(e,t,n){if(n&4194240){var r=t.lanes;r&=e.pendingLanes,n|=r,t.lanes=n,kd(e,n)}}var Ii={readContext:Ht,useCallback:Ke,useContext:Ke,useEffect:Ke,useImperativeHandle:Ke,useInsertionEffect:Ke,useLayoutEffect:Ke,useMemo:Ke,useReducer:Ke,useRef:Ke,useState:Ke,useDebugValue:Ke,useDeferredValue:Ke,useTransition:Ke,useMutableSource:Ke,useSyncExternalStore:Ke,useId:Ke,unstable_isNewReconciler:!1},Bg={readContext:Ht,useCallback:function(e,t){return dn().memoizedState=[e,t===void 0?null:t],e},useContext:Ht,useEffect:ih,useImperativeHandle:function(e,t,n){return n=n!=null?n.concat([e]):null,ii(4194308,4,cf.bind(null,t,e),n)},useLayoutEffect:function(e,t){return ii(4194308,4,e,t)},useInsertionEffect:function(e,t){return ii(4,2,e,t)},useMemo:function(e,t){var n=dn();return t=t===void 0?null:t,e=e(),n.memoizedState=[e,t],e},useReducer:function(e,t,n){var r=dn();return t=n!==void 0?n(t):t,r.memoizedState=r.baseState=t,e={pending:null,interleaved:null,lanes:0,dispatch:null,lastRenderedReducer:e,lastRenderedState:t},r.queue=e,e=e.dispatch=zg.bind(null,we,e),[r.memoizedState,e]},useRef:function(e){var t=dn();return e={current:e},t.memoizedState=e},useState:oh,useDebugValue:Vd,useDeferredValue:function(e){return dn().memoizedState=e},useTransition:function(){var e=oh(!1),t=e[0];return e=jg.bind(null,e[1]),dn().memoizedState=e,[t,e]},useMutableSource:function(){},useSyncExternalStore:function(e,t,n){var r=we,a=dn();if(fe){if(n===void 0)throw Error(N(407));n=n()}else{if(n=t(),$e===null)throw Error(N(349));xr&30||tf(r,t,n)}a.memoizedState=n;var o={value:n,getSnapshot:t};return a.queue=o,ih(rf.bind(null,r,o,e),[e]),r.flags|=2048,go(9,nf.bind(null,r,o,n,t),void 0,null),n},useId:function(){var e=dn(),t=$e.identifierPrefix;if(fe){var n=En,r=kn;n=(r&~(1<<32-Jt(r)-1)).toString(32)+n,t=":"+t+"R"+n,n=fo++,0<n&&(t+="H"+n.toString(32)),t+=":"}else n=Hg++,t=":"+t+"r"+n.toString(32)+":";return e.memoizedState=t},unstable_isNewReconciler:!1},Wg={readContext:Ht,useCallback:uf,useContext:Ht,useEffect:Ud,useImperativeHandle:hf,useInsertionEffect:lf,useLayoutEffect:df,useMemo:pf,useReducer:Os,useRef:sf,useState:function(){return Os(mo)},useDebugValue:Vd,useDeferredValue:function(e){var t=jt();return ff(t,Pe.memoizedState,e)},useTransition:function(){var e=Os(mo)[0],t=jt().memoizedState;return[e,t]},useMutableSource:Jp,useSyncExternalStore:ef,useId:mf,unstable_isNewReconciler:!1},Ug={readContext:Ht,useCallback:uf,useContext:Ht,useEffect:Ud,useImperativeHandle:hf,useInsertionEffect:lf,useLayoutEffect:df,useMemo:pf,useReducer:Is,useRef:sf,useState:function(){return Is(mo)},useDebugValue:Vd,useDeferredValue:function(e){var t=jt();return Pe===null?t.memoizedState=e:ff(t,Pe.memoizedState,e)},useTransition:function(){var e=Is(mo)[0],t=jt().memoizedState;return[e,t]},useMutableSource:Jp,useSyncExternalStore:ef,useId:mf,unstable_isNewReconciler:!1};function Kt(e,t){if(e&&e.defaultProps){t=ye({},t),e=e.defaultProps;for(var n in e)t[n]===void 0&&(t[n]=e[n]);return t}return t}function Ol(e,t,n,r){t=e.memoizedState,n=n(r,t),n=n==null?t:ye({},t,n),e.memoizedState=n,e.lanes===0&&(e.updateQueue.baseState=n)}var Zi={isMounted:function(e){return(e=e._reactInternals)?kr(e)===e:!1},enqueueSetState:function(e,t,n){e=e._reactInternals;var r=et(),a=Yn(e),o=Sn(r,a);o.payload=t,n!=null&&(o.callback=n),t=Kn(e,o,a),t!==null&&(en(t,e,a,r),ai(t,e,a))},enqueueReplaceState:function(e,t,n){e=e._reactInternals;var r=et(),a=Yn(e),o=Sn(r,a);o.tag=1,o.payload=t,n!=null&&(o.callback=n),t=Kn(e,o,a),t!==null&&(en(t,e,a,r),ai(t,e,a))},enqueueForceUpdate:function(e,t){e=e._reactInternals;var n=et(),r=Yn(e),a=Sn(n,r);a.tag=2,t!=null&&(a.callback=t),t=Kn(e,a,r),t!==null&&(en(t,e,r,n),ai(t,e,r))}};function sh(e,t,n,r,a,o,i){return e=e.stateNode,typeof e.shouldComponentUpdate=="function"?e.shouldComponentUpdate(r,o,i):t.prototype&&t.prototype.isPureReactComponent?!so(n,r)||!so(a,o):!0}function wf(e,t,n){var r=!1,a=Zn,o=t.contextType;return typeof o=="object"&&o!==null?o=Ht(o):(a=ft(t)?gr:Qe.current,r=t.contextTypes,o=(r=r!=null)?la(e,a):Zn),t=new t(n,o),e.memoizedState=t.state!==null&&t.state!==void 0?t.state:null,t.updater=Zi,e.stateNode=t,t._reactInternals=e,r&&(e=e.stateNode,e.__reactInternalMemoizedUnmaskedChildContext=a,e.__reactInternalMemoizedMaskedChildContext=o),t}function lh(e,t,n,r){e=t.state,typeof t.componentWillReceiveProps=="function"&&t.componentWillReceiveProps(n,r),typeof t.UNSAFE_componentWillReceiveProps=="function"&&t.UNSAFE_componentWillReceiveProps(n,r),t.state!==e&&Zi.enqueueReplaceState(t,t.state,null)}function Il(e,t,n,r){var a=e.stateNode;a.props=n,a.state=e.memoizedState,a.refs={},$d(e);var o=t.contextType;typeof o=="object"&&o!==null?a.context=Ht(o):(o=ft(t)?gr:Qe.current,a.context=la(e,o)),a.state=e.memoizedState,o=t.getDerivedStateFromProps,typeof o=="function"&&(Ol(e,t,o,n),a.state=e.memoizedState),typeof t.getDerivedStateFromProps=="function"||typeof a.getSnapshotBeforeUpdate=="function"||typeof a.UNSAFE_componentWillMount!="function"&&typeof a.componentWillMount!="function"||(t=a.state,typeof a.componentWillMount=="function"&&a.componentWillMount(),typeof a.UNSAFE_componentWillMount=="function"&&a.UNSAFE_componentWillMount(),t!==a.state&&Zi.enqueueReplaceState(a,a.state,null),Li(e,n,a,r),a.state=e.memoizedState),typeof a.componentDidMount=="function"&&(e.flags|=4194308)}function ua(e,t){try{var n="",r=t;do n+=xm(r),r=r.return;while(r);var a=n}catch(o){a=`
Error generating stack: `+o.message+`
`+o.stack}return{value:e,source:t,stack:a,digest:null}}function Ms(e,t,n){return{value:e,source:null,stack:n??null,digest:t??null}}function Ml(e,t){try{console.error(t.value)}catch(n){setTimeout(function(){throw n})}}var Vg=typeof WeakMap=="function"?WeakMap:Map;function yf(e,t,n){n=Sn(-1,n),n.tag=3,n.payload={element:null};var r=t.value;return n.callback=function(){Di||(Di=!0,Vl=r),Ml(e,t)},n}function bf(e,t,n){n=Sn(-1,n),n.tag=3;var r=e.type.getDerivedStateFromError;if(typeof r=="function"){var a=t.value;n.payload=function(){return r(a)},n.callback=function(){Ml(e,t)}}var o=e.stateNode;return o!==null&&typeof o.componentDidCatch=="function"&&(n.callback=function(){Ml(e,t),typeof r!="function"&&(Xn===null?Xn=new Set([this]):Xn.add(this));var i=t.stack;this.componentDidCatch(t.value,{componentStack:i!==null?i:""})}),n}function dh(e,t,n){var r=e.pingCache;if(r===null){r=e.pingCache=new Vg;var a=new Set;r.set(t,a)}else a=r.get(t),a===void 0&&(a=new Set,r.set(t,a));a.has(n)||(a.add(n),e=ov.bind(null,e,t,n),t.then(e,e))}function ch(e){do{var t;if((t=e.tag===13)&&(t=e.memoizedState,t=t!==null?t.dehydrated!==null:!0),t)return e;e=e.return}while(e!==null);return null}function hh(e,t,n,r,a){return e.mode&1?(e.flags|=65536,e.lanes=a,e):(e===t?e.flags|=65536:(e.flags|=128,n.flags|=131072,n.flags&=-52805,n.tag===1&&(n.alternate===null?n.tag=17:(t=Sn(-1,1),t.tag=2,Kn(n,t,1))),n.lanes|=1),e)}var Gg=An.ReactCurrentOwner,ut=!1;function Je(e,t,n,r){t.child=e===null?Yp(t,null,n,r):ca(t,e.child,n,r)}function uh(e,t,n,r,a){n=n.render;var o=t.ref;return ra(t,a),r=Bd(e,t,n,r,o,a),n=Wd(),e!==null&&!ut?(t.updateQueue=e.updateQueue,t.flags&=-2053,e.lanes&=~a,_n(e,t,a)):(fe&&n&&Ad(t),t.flags|=1,Je(e,t,r,a),t.child)}function ph(e,t,n,r,a){if(e===null){var o=n.type;return typeof o=="function"&&!Jd(o)&&o.defaultProps===void 0&&n.compare===null&&n.defaultProps===void 0?(t.tag=15,t.type=o,kf(e,t,o,r,a)):(e=ci(n.type,null,r,t,t.mode,a),e.ref=t.ref,e.return=t,t.child=e)}if(o=e.child,!(e.lanes&a)){var i=o.memoizedProps;if(n=n.compare,n=n!==null?n:so,n(i,r)&&e.ref===t.ref)return _n(e,t,a)}return t.flags|=1,e=Qn(o,r),e.ref=t.ref,e.return=t,t.child=e}function kf(e,t,n,r,a){if(e!==null){var o=e.memoizedProps;if(so(o,r)&&e.ref===t.ref)if(ut=!1,t.pendingProps=r=o,(e.lanes&a)!==0)e.flags&131072&&(ut=!0);else return t.lanes=e.lanes,_n(e,t,a)}return Dl(e,t,n,r,a)}function Ef(e,t,n){var r=t.pendingProps,a=r.children,o=e!==null?e.memoizedState:null;if(r.mode==="hidden")if(!(t.mode&1))t.memoizedState={baseLanes:0,cachePool:null,transitions:null},ce(qr,bt),bt|=n;else{if(!(n&1073741824))return e=o!==null?o.baseLanes|n:n,t.lanes=t.childLanes=1073741824,t.memoizedState={baseLanes:e,cachePool:null,transitions:null},t.updateQueue=null,ce(qr,bt),bt|=e,null;t.memoizedState={baseLanes:0,cachePool:null,transitions:null},r=o!==null?o.baseLanes:n,ce(qr,bt),bt|=r}else o!==null?(r=o.baseLanes|n,t.memoizedState=null):r=n,ce(qr,bt),bt|=r;return Je(e,t,a,n),t.child}function Sf(e,t){var n=t.ref;(e===null&&n!==null||e!==null&&e.ref!==n)&&(t.flags|=512,t.flags|=2097152)}function Dl(e,t,n,r,a){var o=ft(n)?gr:Qe.current;return o=la(t,o),ra(t,a),n=Bd(e,t,n,r,o,a),r=Wd(),e!==null&&!ut?(t.updateQueue=e.updateQueue,t.flags&=-2053,e.lanes&=~a,_n(e,t,a)):(fe&&r&&Ad(t),t.flags|=1,Je(e,t,n,a),t.child)}function fh(e,t,n,r,a){if(ft(n)){var o=!0;Ci(t)}else o=!1;if(ra(t,a),t.stateNode===null)si(e,t),wf(t,n,r),Il(t,n,r,a),r=!0;else if(e===null){var i=t.stateNode,l=t.memoizedProps;i.props=l;var d=i.context,u=n.contextType;typeof u=="object"&&u!==null?u=Ht(u):(u=ft(n)?gr:Qe.current,u=la(t,u));var g=n.getDerivedStateFromProps,x=typeof g=="function"||typeof i.getSnapshotBeforeUpdate=="function";x||typeof i.UNSAFE_componentWillReceiveProps!="function"&&typeof i.componentWillReceiveProps!="function"||(l!==r||d!==u)&&lh(t,i,r,u),$n=!1;var w=t.memoizedState;i.state=w,Li(t,r,i,a),d=t.memoizedState,l!==r||w!==d||pt.current||$n?(typeof g=="function"&&(Ol(t,n,g,r),d=t.memoizedState),(l=$n||sh(t,n,l,r,w,d,u))?(x||typeof i.UNSAFE_componentWillMount!="function"&&typeof i.componentWillMount!="function"||(typeof i.componentWillMount=="function"&&i.componentWillMount(),typeof i.UNSAFE_componentWillMount=="function"&&i.UNSAFE_componentWillMount()),typeof i.componentDidMount=="function"&&(t.flags|=4194308)):(typeof i.componentDidMount=="function"&&(t.flags|=4194308),t.memoizedProps=r,t.memoizedState=d),i.props=r,i.state=d,i.context=u,r=l):(typeof i.componentDidMount=="function"&&(t.flags|=4194308),r=!1)}else{i=t.stateNode,qp(e,t),l=t.memoizedProps,u=t.type===t.elementType?l:Kt(t.type,l),i.props=u,x=t.pendingProps,w=i.context,d=n.contextType,typeof d=="object"&&d!==null?d=Ht(d):(d=ft(n)?gr:Qe.current,d=la(t,d));var E=n.getDerivedStateFromProps;(g=typeof E=="function"||typeof i.getSnapshotBeforeUpdate=="function")||typeof i.UNSAFE_componentWillReceiveProps!="function"&&typeof i.componentWillReceiveProps!="function"||(l!==x||w!==d)&&lh(t,i,r,d),$n=!1,w=t.memoizedState,i.state=w,Li(t,r,i,a);var R=t.memoizedState;l!==x||w!==R||pt.current||$n?(typeof E=="function"&&(Ol(t,n,E,r),R=t.memoizedState),(u=$n||sh(t,n,u,r,w,R,d)||!1)?(g||typeof i.UNSAFE_componentWillUpdate!="function"&&typeof i.componentWillUpdate!="function"||(typeof i.componentWillUpdate=="function"&&i.componentWillUpdate(r,R,d),typeof i.UNSAFE_componentWillUpdate=="function"&&i.UNSAFE_componentWillUpdate(r,R,d)),typeof i.componentDidUpdate=="function"&&(t.flags|=4),typeof i.getSnapshotBeforeUpdate=="function"&&(t.flags|=1024)):(typeof i.componentDidUpdate!="function"||l===e.memoizedProps&&w===e.memoizedState||(t.flags|=4),typeof i.getSnapshotBeforeUpdate!="function"||l===e.memoizedProps&&w===e.memoizedState||(t.flags|=1024),t.memoizedProps=r,t.memoizedState=R),i.props=r,i.state=R,i.context=d,r=u):(typeof i.componentDidUpdate!="function"||l===e.memoizedProps&&w===e.memoizedState||(t.flags|=4),typeof i.getSnapshotBeforeUpdate!="function"||l===e.memoizedProps&&w===e.memoizedState||(t.flags|=1024),r=!1)}return $l(e,t,n,r,o,a)}function $l(e,t,n,r,a,o){Sf(e,t);var i=(t.flags&128)!==0;if(!r&&!i)return a&&Jc(t,n,!1),_n(e,t,o);r=t.stateNode,Gg.current=t;var l=i&&typeof n.getDerivedStateFromError!="function"?null:r.render();return t.flags|=1,e!==null&&i?(t.child=ca(t,e.child,null,o),t.child=ca(t,null,l,o)):Je(e,t,l,o),t.memoizedState=r.state,a&&Jc(t,n,!0),t.child}function Tf(e){var t=e.stateNode;t.pendingContext?Zc(e,t.pendingContext,t.pendingContext!==t.context):t.context&&Zc(e,t.context,!1),Hd(e,t.containerInfo)}function mh(e,t,n,r,a){return da(),Pd(a),t.flags|=256,Je(e,t,n,r),t.child}var Hl={dehydrated:null,treeContext:null,retryLane:0};function jl(e){return{baseLanes:e,cachePool:null,transitions:null}}function Cf(e,t,n){var r=t.pendingProps,a=xe.current,o=!1,i=(t.flags&128)!==0,l;if((l=i)||(l=e!==null&&e.memoizedState===null?!1:(a&2)!==0),l?(o=!0,t.flags&=-129):(e===null||e.memoizedState!==null)&&(a|=1),ce(xe,a&1),e===null)return Ll(t),e=t.memoizedState,e!==null&&(e=e.dehydrated,e!==null)?(t.mode&1?e.data==="$!"?t.lanes=8:t.lanes=1073741824:t.lanes=1,null):(i=r.children,e=r.fallback,o?(r=t.mode,o=t.child,i={mode:"hidden",children:i},!(r&1)&&o!==null?(o.childLanes=0,o.pendingProps=i):o=ts(i,r,0,null),e=fr(e,r,n,null),o.return=t,e.return=t,o.sibling=e,t.child=o,t.child.memoizedState=jl(n),t.memoizedState=Hl,e):Gd(t,i));if(a=e.memoizedState,a!==null&&(l=a.dehydrated,l!==null))return Kg(e,t,i,r,l,a,n);if(o){o=r.fallback,i=t.mode,a=e.child,l=a.sibling;var d={mode:"hidden",children:r.children};return!(i&1)&&t.child!==a?(r=t.child,r.childLanes=0,r.pendingProps=d,t.deletions=null):(r=Qn(a,d),r.subtreeFlags=a.subtreeFlags&14680064),l!==null?o=Qn(l,o):(o=fr(o,i,n,null),o.flags|=2),o.return=t,r.return=t,r.sibling=o,t.child=r,r=o,o=t.child,i=e.child.memoizedState,i=i===null?jl(n):{baseLanes:i.baseLanes|n,cachePool:null,transitions:i.transitions},o.memoizedState=i,o.childLanes=e.childLanes&~n,t.memoizedState=Hl,r}return o=e.child,e=o.sibling,r=Qn(o,{mode:"visible",children:r.children}),!(t.mode&1)&&(r.lanes=n),r.return=t,r.sibling=null,e!==null&&(n=t.deletions,n===null?(t.deletions=[e],t.flags|=16):n.push(e)),t.child=r,t.memoizedState=null,r}function Gd(e,t){return t=ts({mode:"visible",children:t},e.mode,0,null),t.return=e,e.child=t}function Fo(e,t,n,r){return r!==null&&Pd(r),ca(t,e.child,null,n),e=Gd(t,t.pendingProps.children),e.flags|=2,t.memoizedState=null,e}function Kg(e,t,n,r,a,o,i){if(n)return t.flags&256?(t.flags&=-257,r=Ms(Error(N(422))),Fo(e,t,i,r)):t.memoizedState!==null?(t.child=e.child,t.flags|=128,null):(o=r.fallback,a=t.mode,r=ts({mode:"visible",children:r.children},a,0,null),o=fr(o,a,i,null),o.flags|=2,r.return=t,o.return=t,r.sibling=o,t.child=r,t.mode&1&&ca(t,e.child,null,i),t.child.memoizedState=jl(i),t.memoizedState=Hl,o);if(!(t.mode&1))return Fo(e,t,i,null);if(a.data==="$!"){if(r=a.nextSibling&&a.nextSibling.dataset,r)var l=r.dgst;return r=l,o=Error(N(419)),r=Ms(o,r,void 0),Fo(e,t,i,r)}if(l=(i&e.childLanes)!==0,ut||l){if(r=$e,r!==null){switch(i&-i){case 4:a=2;break;case 16:a=8;break;case 64:case 128:case 256:case 512:case 1024:case 2048:case 4096:case 8192:case 16384:case 32768:case 65536:case 131072:case 262144:case 524288:case 1048576:case 2097152:case 4194304:case 8388608:case 16777216:case 33554432:case 67108864:a=32;break;case 536870912:a=268435456;break;default:a=0}a=a&(r.suspendedLanes|i)?0:a,a!==0&&a!==o.retryLane&&(o.retryLane=a,Rn(e,a),en(r,e,a,-1))}return Zd(),r=Ms(Error(N(421))),Fo(e,t,i,r)}return a.data==="$?"?(t.flags|=128,t.child=e.child,t=iv.bind(null,e),a._reactRetry=t,null):(e=o.treeContext,St=Gn(a.nextSibling),Tt=t,fe=!0,Yt=null,e!==null&&(Pt[Ot++]=kn,Pt[Ot++]=En,Pt[Ot++]=vr,kn=e.id,En=e.overflow,vr=t),t=Gd(t,r.children),t.flags|=4096,t)}function gh(e,t,n){e.lanes|=t;var r=e.alternate;r!==null&&(r.lanes|=t),Pl(e.return,t,n)}function Ds(e,t,n,r,a){var o=e.memoizedState;o===null?e.memoizedState={isBackwards:t,rendering:null,renderingStartTime:0,last:r,tail:n,tailMode:a}:(o.isBackwards=t,o.rendering=null,o.renderingStartTime=0,o.last=r,o.tail=n,o.tailMode=a)}function Rf(e,t,n){var r=t.pendingProps,a=r.revealOrder,o=r.tail;if(Je(e,t,r.children,n),r=xe.current,r&2)r=r&1|2,t.flags|=128;else{if(e!==null&&e.flags&128)e:for(e=t.child;e!==null;){if(e.tag===13)e.memoizedState!==null&&gh(e,n,t);else if(e.tag===19)gh(e,n,t);else if(e.child!==null){e.child.return=e,e=e.child;continue}if(e===t)break e;for(;e.sibling===null;){if(e.return===null||e.return===t)break e;e=e.return}e.sibling.return=e.return,e=e.sibling}r&=1}if(ce(xe,r),!(t.mode&1))t.memoizedState=null;else switch(a){case"forwards":for(n=t.child,a=null;n!==null;)e=n.alternate,e!==null&&Pi(e)===null&&(a=n),n=n.sibling;n=a,n===null?(a=t.child,t.child=null):(a=n.sibling,n.sibling=null),Ds(t,!1,a,n,o);break;case"backwards":for(n=null,a=t.child,t.child=null;a!==null;){if(e=a.alternate,e!==null&&Pi(e)===null){t.child=a;break}e=a.sibling,a.sibling=n,n=a,a=e}Ds(t,!0,n,null,o);break;case"together":Ds(t,!1,null,null,void 0);break;default:t.memoizedState=null}return t.child}function si(e,t){!(t.mode&1)&&e!==null&&(e.alternate=null,t.alternate=null,t.flags|=2)}function _n(e,t,n){if(e!==null&&(t.dependencies=e.dependencies),wr|=t.lanes,!(n&t.childLanes))return null;if(e!==null&&t.child!==e.child)throw Error(N(153));if(t.child!==null){for(e=t.child,n=Qn(e,e.pendingProps),t.child=n,n.return=t;e.sibling!==null;)e=e.sibling,n=n.sibling=Qn(e,e.pendingProps),n.return=t;n.sibling=null}return t.child}function Xg(e,t,n){switch(t.tag){case 3:Tf(t),da();break;case 5:Zp(t);break;case 1:ft(t.type)&&Ci(t);break;case 4:Hd(t,t.stateNode.containerInfo);break;case 10:var r=t.type._context,a=t.memoizedProps.value;ce(Ni,r._currentValue),r._currentValue=a;break;case 13:if(r=t.memoizedState,r!==null)return r.dehydrated!==null?(ce(xe,xe.current&1),t.flags|=128,null):n&t.child.childLanes?Cf(e,t,n):(ce(xe,xe.current&1),e=_n(e,t,n),e!==null?e.sibling:null);ce(xe,xe.current&1);break;case 19:if(r=(n&t.childLanes)!==0,e.flags&128){if(r)return Rf(e,t,n);t.flags|=128}if(a=t.memoizedState,a!==null&&(a.rendering=null,a.tail=null,a.lastEffect=null),ce(xe,xe.current),r)break;return null;case 22:case 23:return t.lanes=0,Ef(e,t,n)}return _n(e,t,n)}var _f,zl,Nf,Af;_f=function(e,t){for(var n=t.child;n!==null;){if(n.tag===5||n.tag===6)e.appendChild(n.stateNode);else if(n.tag!==4&&n.child!==null){n.child.return=n,n=n.child;continue}if(n===t)break;for(;n.sibling===null;){if(n.return===null||n.return===t)return;n=n.return}n.sibling.return=n.return,n=n.sibling}};zl=function(){};Nf=function(e,t,n,r){var a=e.memoizedProps;if(a!==r){e=t.stateNode,ur(un.current);var o=null;switch(n){case"input":a=ll(e,a),r=ll(e,r),o=[];break;case"select":a=ye({},a,{value:void 0}),r=ye({},r,{value:void 0}),o=[];break;case"textarea":a=hl(e,a),r=hl(e,r),o=[];break;default:typeof a.onClick!="function"&&typeof r.onClick=="function"&&(e.onclick=Si)}pl(n,r);var i;n=null;for(u in a)if(!r.hasOwnProperty(u)&&a.hasOwnProperty(u)&&a[u]!=null)if(u==="style"){var l=a[u];for(i in l)l.hasOwnProperty(i)&&(n||(n={}),n[i]="")}else u!=="dangerouslySetInnerHTML"&&u!=="children"&&u!=="suppressContentEditableWarning"&&u!=="suppressHydrationWarning"&&u!=="autoFocus"&&(eo.hasOwnProperty(u)?o||(o=[]):(o=o||[]).push(u,null));for(u in r){var d=r[u];if(l=a!=null?a[u]:void 0,r.hasOwnProperty(u)&&d!==l&&(d!=null||l!=null))if(u==="style")if(l){for(i in l)!l.hasOwnProperty(i)||d&&d.hasOwnProperty(i)||(n||(n={}),n[i]="");for(i in d)d.hasOwnProperty(i)&&l[i]!==d[i]&&(n||(n={}),n[i]=d[i])}else n||(o||(o=[]),o.push(u,n)),n=d;else u==="dangerouslySetInnerHTML"?(d=d?d.__html:void 0,l=l?l.__html:void 0,d!=null&&l!==d&&(o=o||[]).push(u,d)):u==="children"?typeof d!="string"&&typeof d!="number"||(o=o||[]).push(u,""+d):u!=="suppressContentEditableWarning"&&u!=="suppressHydrationWarning"&&(eo.hasOwnProperty(u)?(d!=null&&u==="onScroll"&&he("scroll",e),o||l===d||(o=[])):(o=o||[]).push(u,d))}n&&(o=o||[]).push("style",n);var u=o;(t.updateQueue=u)&&(t.flags|=4)}};Af=function(e,t,n,r){n!==r&&(t.flags|=4)};function Ea(e,t){if(!fe)switch(e.tailMode){case"hidden":t=e.tail;for(var n=null;t!==null;)t.alternate!==null&&(n=t),t=t.sibling;n===null?e.tail=null:n.sibling=null;break;case"collapsed":n=e.tail;for(var r=null;n!==null;)n.alternate!==null&&(r=n),n=n.sibling;r===null?t||e.tail===null?e.tail=null:e.tail.sibling=null:r.sibling=null}}function Xe(e){var t=e.alternate!==null&&e.alternate.child===e.child,n=0,r=0;if(t)for(var a=e.child;a!==null;)n|=a.lanes|a.childLanes,r|=a.subtreeFlags&14680064,r|=a.flags&14680064,a.return=e,a=a.sibling;else for(a=e.child;a!==null;)n|=a.lanes|a.childLanes,r|=a.subtreeFlags,r|=a.flags,a.return=e,a=a.sibling;return e.subtreeFlags|=r,e.childLanes=n,t}function Yg(e,t,n){var r=t.pendingProps;switch(Ld(t),t.tag){case 2:case 16:case 15:case 0:case 11:case 7:case 8:case 12:case 9:case 14:return Xe(t),null;case 1:return ft(t.type)&&Ti(),Xe(t),null;case 3:return r=t.stateNode,ha(),ue(pt),ue(Qe),zd(),r.pendingContext&&(r.context=r.pendingContext,r.pendingContext=null),(e===null||e.child===null)&&(jo(t)?t.flags|=4:e===null||e.memoizedState.isDehydrated&&!(t.flags&256)||(t.flags|=1024,Yt!==null&&(Xl(Yt),Yt=null))),zl(e,t),Xe(t),null;case 5:jd(t);var a=ur(po.current);if(n=t.type,e!==null&&t.stateNode!=null)Nf(e,t,n,r,a),e.ref!==t.ref&&(t.flags|=512,t.flags|=2097152);else{if(!r){if(t.stateNode===null)throw Error(N(166));return Xe(t),null}if(e=ur(un.current),jo(t)){r=t.stateNode,n=t.type;var o=t.memoizedProps;switch(r[cn]=t,r[ho]=o,e=(t.mode&1)!==0,n){case"dialog":he("cancel",r),he("close",r);break;case"iframe":case"object":case"embed":he("load",r);break;case"video":case"audio":for(a=0;a<Da.length;a++)he(Da[a],r);break;case"source":he("error",r);break;case"img":case"image":case"link":he("error",r),he("load",r);break;case"details":he("toggle",r);break;case"input":Tc(r,o),he("invalid",r);break;case"select":r._wrapperState={wasMultiple:!!o.multiple},he("invalid",r);break;case"textarea":Rc(r,o),he("invalid",r)}pl(n,o),a=null;for(var i in o)if(o.hasOwnProperty(i)){var l=o[i];i==="children"?typeof l=="string"?r.textContent!==l&&(o.suppressHydrationWarning!==!0&&Ho(r.textContent,l,e),a=["children",l]):typeof l=="number"&&r.textContent!==""+l&&(o.suppressHydrationWarning!==!0&&Ho(r.textContent,l,e),a=["children",""+l]):eo.hasOwnProperty(i)&&l!=null&&i==="onScroll"&&he("scroll",r)}switch(n){case"input":Ao(r),Cc(r,o,!0);break;case"textarea":Ao(r),_c(r);break;case"select":case"option":break;default:typeof o.onClick=="function"&&(r.onclick=Si)}r=a,t.updateQueue=r,r!==null&&(t.flags|=4)}else{i=a.nodeType===9?a:a.ownerDocument,e==="http://www.w3.org/1999/xhtml"&&(e=rp(n)),e==="http://www.w3.org/1999/xhtml"?n==="script"?(e=i.createElement("div"),e.innerHTML="<script><\/script>",e=e.removeChild(e.firstChild)):typeof r.is=="string"?e=i.createElement(n,{is:r.is}):(e=i.createElement(n),n==="select"&&(i=e,r.multiple?i.multiple=!0:r.size&&(i.size=r.size))):e=i.createElementNS(e,n),e[cn]=t,e[ho]=r,_f(e,t,!1,!1),t.stateNode=e;e:{switch(i=fl(n,r),n){case"dialog":he("cancel",e),he("close",e),a=r;break;case"iframe":case"object":case"embed":he("load",e),a=r;break;case"video":case"audio":for(a=0;a<Da.length;a++)he(Da[a],e);a=r;break;case"source":he("error",e),a=r;break;case"img":case"image":case"link":he("error",e),he("load",e),a=r;break;case"details":he("toggle",e),a=r;break;case"input":Tc(e,r),a=ll(e,r),he("invalid",e);break;case"option":a=r;break;case"select":e._wrapperState={wasMultiple:!!r.multiple},a=ye({},r,{value:void 0}),he("invalid",e);break;case"textarea":Rc(e,r),a=hl(e,r),he("invalid",e);break;default:a=r}pl(n,a),l=a;for(o in l)if(l.hasOwnProperty(o)){var d=l[o];o==="style"?ip(e,d):o==="dangerouslySetInnerHTML"?(d=d?d.__html:void 0,d!=null&&ap(e,d)):o==="children"?typeof d=="string"?(n!=="textarea"||d!=="")&&to(e,d):typeof d=="number"&&to(e,""+d):o!=="suppressContentEditableWarning"&&o!=="suppressHydrationWarning"&&o!=="autoFocus"&&(eo.hasOwnProperty(o)?d!=null&&o==="onScroll"&&he("scroll",e):d!=null&&gd(e,o,d,i))}switch(n){case"input":Ao(e),Cc(e,r,!1);break;case"textarea":Ao(e),_c(e);break;case"option":r.value!=null&&e.setAttribute("value",""+qn(r.value));break;case"select":e.multiple=!!r.multiple,o=r.value,o!=null?Jr(e,!!r.multiple,o,!1):r.defaultValue!=null&&Jr(e,!!r.multiple,r.defaultValue,!0);break;default:typeof a.onClick=="function"&&(e.onclick=Si)}switch(n){case"button":case"input":case"select":case"textarea":r=!!r.autoFocus;break e;case"img":r=!0;break e;default:r=!1}}r&&(t.flags|=4)}t.ref!==null&&(t.flags|=512,t.flags|=2097152)}return Xe(t),null;case 6:if(e&&t.stateNode!=null)Af(e,t,e.memoizedProps,r);else{if(typeof r!="string"&&t.stateNode===null)throw Error(N(166));if(n=ur(po.current),ur(un.current),jo(t)){if(r=t.stateNode,n=t.memoizedProps,r[cn]=t,(o=r.nodeValue!==n)&&(e=Tt,e!==null))switch(e.tag){case 3:Ho(r.nodeValue,n,(e.mode&1)!==0);break;case 5:e.memoizedProps.suppressHydrationWarning!==!0&&Ho(r.nodeValue,n,(e.mode&1)!==0)}o&&(t.flags|=4)}else r=(n.nodeType===9?n:n.ownerDocument).createTextNode(r),r[cn]=t,t.stateNode=r}return Xe(t),null;case 13:if(ue(xe),r=t.memoizedState,e===null||e.memoizedState!==null&&e.memoizedState.dehydrated!==null){if(fe&&St!==null&&t.mode&1&&!(t.flags&128))Kp(),da(),t.flags|=98560,o=!1;else if(o=jo(t),r!==null&&r.dehydrated!==null){if(e===null){if(!o)throw Error(N(318));if(o=t.memoizedState,o=o!==null?o.dehydrated:null,!o)throw Error(N(317));o[cn]=t}else da(),!(t.flags&128)&&(t.memoizedState=null),t.flags|=4;Xe(t),o=!1}else Yt!==null&&(Xl(Yt),Yt=null),o=!0;if(!o)return t.flags&65536?t:null}return t.flags&128?(t.lanes=n,t):(r=r!==null,r!==(e!==null&&e.memoizedState!==null)&&r&&(t.child.flags|=8192,t.mode&1&&(e===null||xe.current&1?Oe===0&&(Oe=3):Zd())),t.updateQueue!==null&&(t.flags|=4),Xe(t),null);case 4:return ha(),zl(e,t),e===null&&lo(t.stateNode.containerInfo),Xe(t),null;case 10:return Md(t.type._context),Xe(t),null;case 17:return ft(t.type)&&Ti(),Xe(t),null;case 19:if(ue(xe),o=t.memoizedState,o===null)return Xe(t),null;if(r=(t.flags&128)!==0,i=o.rendering,i===null)if(r)Ea(o,!1);else{if(Oe!==0||e!==null&&e.flags&128)for(e=t.child;e!==null;){if(i=Pi(e),i!==null){for(t.flags|=128,Ea(o,!1),r=i.updateQueue,r!==null&&(t.updateQueue=r,t.flags|=4),t.subtreeFlags=0,r=n,n=t.child;n!==null;)o=n,e=r,o.flags&=14680066,i=o.alternate,i===null?(o.childLanes=0,o.lanes=e,o.child=null,o.subtreeFlags=0,o.memoizedProps=null,o.memoizedState=null,o.updateQueue=null,o.dependencies=null,o.stateNode=null):(o.childLanes=i.childLanes,o.lanes=i.lanes,o.child=i.child,o.subtreeFlags=0,o.deletions=null,o.memoizedProps=i.memoizedProps,o.memoizedState=i.memoizedState,o.updateQueue=i.updateQueue,o.type=i.type,e=i.dependencies,o.dependencies=e===null?null:{lanes:e.lanes,firstContext:e.firstContext}),n=n.sibling;return ce(xe,xe.current&1|2),t.child}e=e.sibling}o.tail!==null&&Se()>pa&&(t.flags|=128,r=!0,Ea(o,!1),t.lanes=4194304)}else{if(!r)if(e=Pi(i),e!==null){if(t.flags|=128,r=!0,n=e.updateQueue,n!==null&&(t.updateQueue=n,t.flags|=4),Ea(o,!0),o.tail===null&&o.tailMode==="hidden"&&!i.alternate&&!fe)return Xe(t),null}else 2*Se()-o.renderingStartTime>pa&&n!==1073741824&&(t.flags|=128,r=!0,Ea(o,!1),t.lanes=4194304);o.isBackwards?(i.sibling=t.child,t.child=i):(n=o.last,n!==null?n.sibling=i:t.child=i,o.last=i)}return o.tail!==null?(t=o.tail,o.rendering=t,o.tail=t.sibling,o.renderingStartTime=Se(),t.sibling=null,n=xe.current,ce(xe,r?n&1|2:n&1),t):(Xe(t),null);case 22:case 23:return qd(),r=t.memoizedState!==null,e!==null&&e.memoizedState!==null!==r&&(t.flags|=8192),r&&t.mode&1?bt&1073741824&&(Xe(t),t.subtreeFlags&6&&(t.flags|=8192)):Xe(t),null;case 24:return null;case 25:return null}throw Error(N(156,t.tag))}function Qg(e,t){switch(Ld(t),t.tag){case 1:return ft(t.type)&&Ti(),e=t.flags,e&65536?(t.flags=e&-65537|128,t):null;case 3:return ha(),ue(pt),ue(Qe),zd(),e=t.flags,e&65536&&!(e&128)?(t.flags=e&-65537|128,t):null;case 5:return jd(t),null;case 13:if(ue(xe),e=t.memoizedState,e!==null&&e.dehydrated!==null){if(t.alternate===null)throw Error(N(340));da()}return e=t.flags,e&65536?(t.flags=e&-65537|128,t):null;case 19:return ue(xe),null;case 4:return ha(),null;case 10:return Md(t.type._context),null;case 22:case 23:return qd(),null;case 24:return null;default:return null}}var Bo=!1,Ye=!1,qg=typeof WeakSet=="function"?WeakSet:Set,D=null;function Qr(e,t){var n=e.ref;if(n!==null)if(typeof n=="function")try{n(null)}catch(r){Ee(e,t,r)}else n.current=null}function Fl(e,t,n){try{n()}catch(r){Ee(e,t,r)}}var vh=!1;function Zg(e,t){if(Sl=bi,e=Ip(),Nd(e)){if("selectionStart"in e)var n={start:e.selectionStart,end:e.selectionEnd};else e:{n=(n=e.ownerDocument)&&n.defaultView||window;var r=n.getSelection&&n.getSelection();if(r&&r.rangeCount!==0){n=r.anchorNode;var a=r.anchorOffset,o=r.focusNode;r=r.focusOffset;try{n.nodeType,o.nodeType}catch{n=null;break e}var i=0,l=-1,d=-1,u=0,g=0,x=e,w=null;t:for(;;){for(var E;x!==n||a!==0&&x.nodeType!==3||(l=i+a),x!==o||r!==0&&x.nodeType!==3||(d=i+r),x.nodeType===3&&(i+=x.nodeValue.length),(E=x.firstChild)!==null;)w=x,x=E;for(;;){if(x===e)break t;if(w===n&&++u===a&&(l=i),w===o&&++g===r&&(d=i),(E=x.nextSibling)!==null)break;x=w,w=x.parentNode}x=E}n=l===-1||d===-1?null:{start:l,end:d}}else n=null}n=n||{start:0,end:0}}else n=null;for(Tl={focusedElem:e,selectionRange:n},bi=!1,D=t;D!==null;)if(t=D,e=t.child,(t.subtreeFlags&1028)!==0&&e!==null)e.return=t,D=e;else for(;D!==null;){t=D;try{var R=t.alternate;if(t.flags&1024)switch(t.tag){case 0:case 11:case 15:break;case 1:if(R!==null){var C=R.memoizedProps,j=R.memoizedState,h=t.stateNode,p=h.getSnapshotBeforeUpdate(t.elementType===t.type?C:Kt(t.type,C),j);h.__reactInternalSnapshotBeforeUpdate=p}break;case 3:var f=t.stateNode.containerInfo;f.nodeType===1?f.textContent="":f.nodeType===9&&f.documentElement&&f.removeChild(f.documentElement);break;case 5:case 6:case 4:case 17:break;default:throw Error(N(163))}}catch(m){Ee(t,t.return,m)}if(e=t.sibling,e!==null){e.return=t.return,D=e;break}D=t.return}return R=vh,vh=!1,R}function Xa(e,t,n){var r=t.updateQueue;if(r=r!==null?r.lastEffect:null,r!==null){var a=r=r.next;do{if((a.tag&e)===e){var o=a.destroy;a.destroy=void 0,o!==void 0&&Fl(t,n,o)}a=a.next}while(a!==r)}}function Ji(e,t){if(t=t.updateQueue,t=t!==null?t.lastEffect:null,t!==null){var n=t=t.next;do{if((n.tag&e)===e){var r=n.create;n.destroy=r()}n=n.next}while(n!==t)}}function Bl(e){var t=e.ref;if(t!==null){var n=e.stateNode;switch(e.tag){case 5:e=n;break;default:e=n}typeof t=="function"?t(e):t.current=e}}function Lf(e){var t=e.alternate;t!==null&&(e.alternate=null,Lf(t)),e.child=null,e.deletions=null,e.sibling=null,e.tag===5&&(t=e.stateNode,t!==null&&(delete t[cn],delete t[ho],delete t[_l],delete t[Ig],delete t[Mg])),e.stateNode=null,e.return=null,e.dependencies=null,e.memoizedProps=null,e.memoizedState=null,e.pendingProps=null,e.stateNode=null,e.updateQueue=null}function Pf(e){return e.tag===5||e.tag===3||e.tag===4}function xh(e){e:for(;;){for(;e.sibling===null;){if(e.return===null||Pf(e.return))return null;e=e.return}for(e.sibling.return=e.return,e=e.sibling;e.tag!==5&&e.tag!==6&&e.tag!==18;){if(e.flags&2||e.child===null||e.tag===4)continue e;e.child.return=e,e=e.child}if(!(e.flags&2))return e.stateNode}}function Wl(e,t,n){var r=e.tag;if(r===5||r===6)e=e.stateNode,t?n.nodeType===8?n.parentNode.insertBefore(e,t):n.insertBefore(e,t):(n.nodeType===8?(t=n.parentNode,t.insertBefore(e,n)):(t=n,t.appendChild(e)),n=n._reactRootContainer,n!=null||t.onclick!==null||(t.onclick=Si));else if(r!==4&&(e=e.child,e!==null))for(Wl(e,t,n),e=e.sibling;e!==null;)Wl(e,t,n),e=e.sibling}function Ul(e,t,n){var r=e.tag;if(r===5||r===6)e=e.stateNode,t?n.insertBefore(e,t):n.appendChild(e);else if(r!==4&&(e=e.child,e!==null))for(Ul(e,t,n),e=e.sibling;e!==null;)Ul(e,t,n),e=e.sibling}var ze=null,Xt=!1;function In(e,t,n){for(n=n.child;n!==null;)Of(e,t,n),n=n.sibling}function Of(e,t,n){if(hn&&typeof hn.onCommitFiberUnmount=="function")try{hn.onCommitFiberUnmount(Vi,n)}catch{}switch(n.tag){case 5:Ye||Qr(n,t);case 6:var r=ze,a=Xt;ze=null,In(e,t,n),ze=r,Xt=a,ze!==null&&(Xt?(e=ze,n=n.stateNode,e.nodeType===8?e.parentNode.removeChild(n):e.removeChild(n)):ze.removeChild(n.stateNode));break;case 18:ze!==null&&(Xt?(e=ze,n=n.stateNode,e.nodeType===8?Ns(e.parentNode,n):e.nodeType===1&&Ns(e,n),oo(e)):Ns(ze,n.stateNode));break;case 4:r=ze,a=Xt,ze=n.stateNode.containerInfo,Xt=!0,In(e,t,n),ze=r,Xt=a;break;case 0:case 11:case 14:case 15:if(!Ye&&(r=n.updateQueue,r!==null&&(r=r.lastEffect,r!==null))){a=r=r.next;do{var o=a,i=o.destroy;o=o.tag,i!==void 0&&(o&2||o&4)&&Fl(n,t,i),a=a.next}while(a!==r)}In(e,t,n);break;case 1:if(!Ye&&(Qr(n,t),r=n.stateNode,typeof r.componentWillUnmount=="function"))try{r.props=n.memoizedProps,r.state=n.memoizedState,r.componentWillUnmount()}catch(l){Ee(n,t,l)}In(e,t,n);break;case 21:In(e,t,n);break;case 22:n.mode&1?(Ye=(r=Ye)||n.memoizedState!==null,In(e,t,n),Ye=r):In(e,t,n);break;default:In(e,t,n)}}function wh(e){var t=e.updateQueue;if(t!==null){e.updateQueue=null;var n=e.stateNode;n===null&&(n=e.stateNode=new qg),t.forEach(function(r){var a=sv.bind(null,e,r);n.has(r)||(n.add(r),r.then(a,a))})}}function Gt(e,t){var n=t.deletions;if(n!==null)for(var r=0;r<n.length;r++){var a=n[r];try{var o=e,i=t,l=i;e:for(;l!==null;){switch(l.tag){case 5:ze=l.stateNode,Xt=!1;break e;case 3:ze=l.stateNode.containerInfo,Xt=!0;break e;case 4:ze=l.stateNode.containerInfo,Xt=!0;break e}l=l.return}if(ze===null)throw Error(N(160));Of(o,i,a),ze=null,Xt=!1;var d=a.alternate;d!==null&&(d.return=null),a.return=null}catch(u){Ee(a,t,u)}}if(t.subtreeFlags&12854)for(t=t.child;t!==null;)If(t,e),t=t.sibling}function If(e,t){var n=e.alternate,r=e.flags;switch(e.tag){case 0:case 11:case 14:case 15:if(Gt(t,e),ln(e),r&4){try{Xa(3,e,e.return),Ji(3,e)}catch(C){Ee(e,e.return,C)}try{Xa(5,e,e.return)}catch(C){Ee(e,e.return,C)}}break;case 1:Gt(t,e),ln(e),r&512&&n!==null&&Qr(n,n.return);break;case 5:if(Gt(t,e),ln(e),r&512&&n!==null&&Qr(n,n.return),e.flags&32){var a=e.stateNode;try{to(a,"")}catch(C){Ee(e,e.return,C)}}if(r&4&&(a=e.stateNode,a!=null)){var o=e.memoizedProps,i=n!==null?n.memoizedProps:o,l=e.type,d=e.updateQueue;if(e.updateQueue=null,d!==null)try{l==="input"&&o.type==="radio"&&o.name!=null&&tp(a,o),fl(l,i);var u=fl(l,o);for(i=0;i<d.length;i+=2){var g=d[i],x=d[i+1];g==="style"?ip(a,x):g==="dangerouslySetInnerHTML"?ap(a,x):g==="children"?to(a,x):gd(a,g,x,u)}switch(l){case"input":dl(a,o);break;case"textarea":np(a,o);break;case"select":var w=a._wrapperState.wasMultiple;a._wrapperState.wasMultiple=!!o.multiple;var E=o.value;E!=null?Jr(a,!!o.multiple,E,!1):w!==!!o.multiple&&(o.defaultValue!=null?Jr(a,!!o.multiple,o.defaultValue,!0):Jr(a,!!o.multiple,o.multiple?[]:"",!1))}a[ho]=o}catch(C){Ee(e,e.return,C)}}break;case 6:if(Gt(t,e),ln(e),r&4){if(e.stateNode===null)throw Error(N(162));a=e.stateNode,o=e.memoizedProps;try{a.nodeValue=o}catch(C){Ee(e,e.return,C)}}break;case 3:if(Gt(t,e),ln(e),r&4&&n!==null&&n.memoizedState.isDehydrated)try{oo(t.containerInfo)}catch(C){Ee(e,e.return,C)}break;case 4:Gt(t,e),ln(e);break;case 13:Gt(t,e),ln(e),a=e.child,a.flags&8192&&(o=a.memoizedState!==null,a.stateNode.isHidden=o,!o||a.alternate!==null&&a.alternate.memoizedState!==null||(Yd=Se())),r&4&&wh(e);break;case 22:if(g=n!==null&&n.memoizedState!==null,e.mode&1?(Ye=(u=Ye)||g,Gt(t,e),Ye=u):Gt(t,e),ln(e),r&8192){if(u=e.memoizedState!==null,(e.stateNode.isHidden=u)&&!g&&e.mode&1)for(D=e,g=e.child;g!==null;){for(x=D=g;D!==null;){switch(w=D,E=w.child,w.tag){case 0:case 11:case 14:case 15:Xa(4,w,w.return);break;case 1:Qr(w,w.return);var R=w.stateNode;if(typeof R.componentWillUnmount=="function"){r=w,n=w.return;try{t=r,R.props=t.memoizedProps,R.state=t.memoizedState,R.componentWillUnmount()}catch(C){Ee(r,n,C)}}break;case 5:Qr(w,w.return);break;case 22:if(w.memoizedState!==null){bh(x);continue}}E!==null?(E.return=w,D=E):bh(x)}g=g.sibling}e:for(g=null,x=e;;){if(x.tag===5){if(g===null){g=x;try{a=x.stateNode,u?(o=a.style,typeof o.setProperty=="function"?o.setProperty("display","none","important"):o.display="none"):(l=x.stateNode,d=x.memoizedProps.style,i=d!=null&&d.hasOwnProperty("display")?d.display:null,l.style.display=op("display",i))}catch(C){Ee(e,e.return,C)}}}else if(x.tag===6){if(g===null)try{x.stateNode.nodeValue=u?"":x.memoizedProps}catch(C){Ee(e,e.return,C)}}else if((x.tag!==22&&x.tag!==23||x.memoizedState===null||x===e)&&x.child!==null){x.child.return=x,x=x.child;continue}if(x===e)break e;for(;x.sibling===null;){if(x.return===null||x.return===e)break e;g===x&&(g=null),x=x.return}g===x&&(g=null),x.sibling.return=x.return,x=x.sibling}}break;case 19:Gt(t,e),ln(e),r&4&&wh(e);break;case 21:break;default:Gt(t,e),ln(e)}}function ln(e){var t=e.flags;if(t&2){try{e:{for(var n=e.return;n!==null;){if(Pf(n)){var r=n;break e}n=n.return}throw Error(N(160))}switch(r.tag){case 5:var a=r.stateNode;r.flags&32&&(to(a,""),r.flags&=-33);var o=xh(e);Ul(e,o,a);break;case 3:case 4:var i=r.stateNode.containerInfo,l=xh(e);Wl(e,l,i);break;default:throw Error(N(161))}}catch(d){Ee(e,e.return,d)}e.flags&=-3}t&4096&&(e.flags&=-4097)}function Jg(e,t,n){D=e,Mf(e)}function Mf(e,t,n){for(var r=(e.mode&1)!==0;D!==null;){var a=D,o=a.child;if(a.tag===22&&r){var i=a.memoizedState!==null||Bo;if(!i){var l=a.alternate,d=l!==null&&l.memoizedState!==null||Ye;l=Bo;var u=Ye;if(Bo=i,(Ye=d)&&!u)for(D=a;D!==null;)i=D,d=i.child,i.tag===22&&i.memoizedState!==null?kh(a):d!==null?(d.return=i,D=d):kh(a);for(;o!==null;)D=o,Mf(o),o=o.sibling;D=a,Bo=l,Ye=u}yh(e)}else a.subtreeFlags&8772&&o!==null?(o.return=a,D=o):yh(e)}}function yh(e){for(;D!==null;){var t=D;if(t.flags&8772){var n=t.alternate;try{if(t.flags&8772)switch(t.tag){case 0:case 11:case 15:Ye||Ji(5,t);break;case 1:var r=t.stateNode;if(t.flags&4&&!Ye)if(n===null)r.componentDidMount();else{var a=t.elementType===t.type?n.memoizedProps:Kt(t.type,n.memoizedProps);r.componentDidUpdate(a,n.memoizedState,r.__reactInternalSnapshotBeforeUpdate)}var o=t.updateQueue;o!==null&&ah(t,o,r);break;case 3:var i=t.updateQueue;if(i!==null){if(n=null,t.child!==null)switch(t.child.tag){case 5:n=t.child.stateNode;break;case 1:n=t.child.stateNode}ah(t,i,n)}break;case 5:var l=t.stateNode;if(n===null&&t.flags&4){n=l;var d=t.memoizedProps;switch(t.type){case"button":case"input":case"select":case"textarea":d.autoFocus&&n.focus();break;case"img":d.src&&(n.src=d.src)}}break;case 6:break;case 4:break;case 12:break;case 13:if(t.memoizedState===null){var u=t.alternate;if(u!==null){var g=u.memoizedState;if(g!==null){var x=g.dehydrated;x!==null&&oo(x)}}}break;case 19:case 17:case 21:case 22:case 23:case 25:break;default:throw Error(N(163))}Ye||t.flags&512&&Bl(t)}catch(w){Ee(t,t.return,w)}}if(t===e){D=null;break}if(n=t.sibling,n!==null){n.return=t.return,D=n;break}D=t.return}}function bh(e){for(;D!==null;){var t=D;if(t===e){D=null;break}var n=t.sibling;if(n!==null){n.return=t.return,D=n;break}D=t.return}}function kh(e){for(;D!==null;){var t=D;try{switch(t.tag){case 0:case 11:case 15:var n=t.return;try{Ji(4,t)}catch(d){Ee(t,n,d)}break;case 1:var r=t.stateNode;if(typeof r.componentDidMount=="function"){var a=t.return;try{r.componentDidMount()}catch(d){Ee(t,a,d)}}var o=t.return;try{Bl(t)}catch(d){Ee(t,o,d)}break;case 5:var i=t.return;try{Bl(t)}catch(d){Ee(t,i,d)}}}catch(d){Ee(t,t.return,d)}if(t===e){D=null;break}var l=t.sibling;if(l!==null){l.return=t.return,D=l;break}D=t.return}}var ev=Math.ceil,Mi=An.ReactCurrentDispatcher,Kd=An.ReactCurrentOwner,$t=An.ReactCurrentBatchConfig,te=0,$e=null,_e=null,Fe=0,bt=0,qr=tr(0),Oe=0,vo=null,wr=0,es=0,Xd=0,Ya=null,ht=null,Yd=0,pa=1/0,vn=null,Di=!1,Vl=null,Xn=null,Wo=!1,Bn=null,$i=0,Qa=0,Gl=null,li=-1,di=0;function et(){return te&6?Se():li!==-1?li:li=Se()}function Yn(e){return e.mode&1?te&2&&Fe!==0?Fe&-Fe:$g.transition!==null?(di===0&&(di=xp()),di):(e=re,e!==0||(e=window.event,e=e===void 0?16:Tp(e.type)),e):1}function en(e,t,n,r){if(50<Qa)throw Qa=0,Gl=null,Error(N(185));ko(e,n,r),(!(te&2)||e!==$e)&&(e===$e&&(!(te&2)&&(es|=n),Oe===4&&zn(e,Fe)),mt(e,r),n===1&&te===0&&!(t.mode&1)&&(pa=Se()+500,Qi&&nr()))}function mt(e,t){var n=e.callbackNode;$m(e,t);var r=yi(e,e===$e?Fe:0);if(r===0)n!==null&&Lc(n),e.callbackNode=null,e.callbackPriority=0;else if(t=r&-r,e.callbackPriority!==t){if(n!=null&&Lc(n),t===1)e.tag===0?Dg(Eh.bind(null,e)):Up(Eh.bind(null,e)),Pg(function(){!(te&6)&&nr()}),n=null;else{switch(wp(r)){case 1:n=bd;break;case 4:n=gp;break;case 16:n=wi;break;case 536870912:n=vp;break;default:n=wi}n=Wf(n,Df.bind(null,e))}e.callbackPriority=t,e.callbackNode=n}}function Df(e,t){if(li=-1,di=0,te&6)throw Error(N(327));var n=e.callbackNode;if(aa()&&e.callbackNode!==n)return null;var r=yi(e,e===$e?Fe:0);if(r===0)return null;if(r&30||r&e.expiredLanes||t)t=Hi(e,r);else{t=r;var a=te;te|=2;var o=Hf();($e!==e||Fe!==t)&&(vn=null,pa=Se()+500,pr(e,t));do try{rv();break}catch(l){$f(e,l)}while(!0);Id(),Mi.current=o,te=a,_e!==null?t=0:($e=null,Fe=0,t=Oe)}if(t!==0){if(t===2&&(a=wl(e),a!==0&&(r=a,t=Kl(e,a))),t===1)throw n=vo,pr(e,0),zn(e,r),mt(e,Se()),n;if(t===6)zn(e,r);else{if(a=e.current.alternate,!(r&30)&&!tv(a)&&(t=Hi(e,r),t===2&&(o=wl(e),o!==0&&(r=o,t=Kl(e,o))),t===1))throw n=vo,pr(e,0),zn(e,r),mt(e,Se()),n;switch(e.finishedWork=a,e.finishedLanes=r,t){case 0:case 1:throw Error(N(345));case 2:lr(e,ht,vn);break;case 3:if(zn(e,r),(r&130023424)===r&&(t=Yd+500-Se(),10<t)){if(yi(e,0)!==0)break;if(a=e.suspendedLanes,(a&r)!==r){et(),e.pingedLanes|=e.suspendedLanes&a;break}e.timeoutHandle=Rl(lr.bind(null,e,ht,vn),t);break}lr(e,ht,vn);break;case 4:if(zn(e,r),(r&4194240)===r)break;for(t=e.eventTimes,a=-1;0<r;){var i=31-Jt(r);o=1<<i,i=t[i],i>a&&(a=i),r&=~o}if(r=a,r=Se()-r,r=(120>r?120:480>r?480:1080>r?1080:1920>r?1920:3e3>r?3e3:4320>r?4320:1960*ev(r/1960))-r,10<r){e.timeoutHandle=Rl(lr.bind(null,e,ht,vn),r);break}lr(e,ht,vn);break;case 5:lr(e,ht,vn);break;default:throw Error(N(329))}}}return mt(e,Se()),e.callbackNode===n?Df.bind(null,e):null}function Kl(e,t){var n=Ya;return e.current.memoizedState.isDehydrated&&(pr(e,t).flags|=256),e=Hi(e,t),e!==2&&(t=ht,ht=n,t!==null&&Xl(t)),e}function Xl(e){ht===null?ht=e:ht.push.apply(ht,e)}function tv(e){for(var t=e;;){if(t.flags&16384){var n=t.updateQueue;if(n!==null&&(n=n.stores,n!==null))for(var r=0;r<n.length;r++){var a=n[r],o=a.getSnapshot;a=a.value;try{if(!tn(o(),a))return!1}catch{return!1}}}if(n=t.child,t.subtreeFlags&16384&&n!==null)n.return=t,t=n;else{if(t===e)break;for(;t.sibling===null;){if(t.return===null||t.return===e)return!0;t=t.return}t.sibling.return=t.return,t=t.sibling}}return!0}function zn(e,t){for(t&=~Xd,t&=~es,e.suspendedLanes|=t,e.pingedLanes&=~t,e=e.expirationTimes;0<t;){var n=31-Jt(t),r=1<<n;e[n]=-1,t&=~r}}function Eh(e){if(te&6)throw Error(N(327));aa();var t=yi(e,0);if(!(t&1))return mt(e,Se()),null;var n=Hi(e,t);if(e.tag!==0&&n===2){var r=wl(e);r!==0&&(t=r,n=Kl(e,r))}if(n===1)throw n=vo,pr(e,0),zn(e,t),mt(e,Se()),n;if(n===6)throw Error(N(345));return e.finishedWork=e.current.alternate,e.finishedLanes=t,lr(e,ht,vn),mt(e,Se()),null}function Qd(e,t){var n=te;te|=1;try{return e(t)}finally{te=n,te===0&&(pa=Se()+500,Qi&&nr())}}function yr(e){Bn!==null&&Bn.tag===0&&!(te&6)&&aa();var t=te;te|=1;var n=$t.transition,r=re;try{if($t.transition=null,re=1,e)return e()}finally{re=r,$t.transition=n,te=t,!(te&6)&&nr()}}function qd(){bt=qr.current,ue(qr)}function pr(e,t){e.finishedWork=null,e.finishedLanes=0;var n=e.timeoutHandle;if(n!==-1&&(e.timeoutHandle=-1,Lg(n)),_e!==null)for(n=_e.return;n!==null;){var r=n;switch(Ld(r),r.tag){case 1:r=r.type.childContextTypes,r!=null&&Ti();break;case 3:ha(),ue(pt),ue(Qe),zd();break;case 5:jd(r);break;case 4:ha();break;case 13:ue(xe);break;case 19:ue(xe);break;case 10:Md(r.type._context);break;case 22:case 23:qd()}n=n.return}if($e=e,_e=e=Qn(e.current,null),Fe=bt=t,Oe=0,vo=null,Xd=es=wr=0,ht=Ya=null,hr!==null){for(t=0;t<hr.length;t++)if(n=hr[t],r=n.interleaved,r!==null){n.interleaved=null;var a=r.next,o=n.pending;if(o!==null){var i=o.next;o.next=a,r.next=i}n.pending=r}hr=null}return e}function $f(e,t){do{var n=_e;try{if(Id(),oi.current=Ii,Oi){for(var r=we.memoizedState;r!==null;){var a=r.queue;a!==null&&(a.pending=null),r=r.next}Oi=!1}if(xr=0,Me=Pe=we=null,Ka=!1,fo=0,Kd.current=null,n===null||n.return===null){Oe=1,vo=t,_e=null;break}e:{var o=e,i=n.return,l=n,d=t;if(t=Fe,l.flags|=32768,d!==null&&typeof d=="object"&&typeof d.then=="function"){var u=d,g=l,x=g.tag;if(!(g.mode&1)&&(x===0||x===11||x===15)){var w=g.alternate;w?(g.updateQueue=w.updateQueue,g.memoizedState=w.memoizedState,g.lanes=w.lanes):(g.updateQueue=null,g.memoizedState=null)}var E=ch(i);if(E!==null){E.flags&=-257,hh(E,i,l,o,t),E.mode&1&&dh(o,u,t),t=E,d=u;var R=t.updateQueue;if(R===null){var C=new Set;C.add(d),t.updateQueue=C}else R.add(d);break e}else{if(!(t&1)){dh(o,u,t),Zd();break e}d=Error(N(426))}}else if(fe&&l.mode&1){var j=ch(i);if(j!==null){!(j.flags&65536)&&(j.flags|=256),hh(j,i,l,o,t),Pd(ua(d,l));break e}}o=d=ua(d,l),Oe!==4&&(Oe=2),Ya===null?Ya=[o]:Ya.push(o),o=i;do{switch(o.tag){case 3:o.flags|=65536,t&=-t,o.lanes|=t;var h=yf(o,d,t);rh(o,h);break e;case 1:l=d;var p=o.type,f=o.stateNode;if(!(o.flags&128)&&(typeof p.getDerivedStateFromError=="function"||f!==null&&typeof f.componentDidCatch=="function"&&(Xn===null||!Xn.has(f)))){o.flags|=65536,t&=-t,o.lanes|=t;var m=bf(o,l,t);rh(o,m);break e}}o=o.return}while(o!==null)}zf(n)}catch(y){t=y,_e===n&&n!==null&&(_e=n=n.return);continue}break}while(!0)}function Hf(){var e=Mi.current;return Mi.current=Ii,e===null?Ii:e}function Zd(){(Oe===0||Oe===3||Oe===2)&&(Oe=4),$e===null||!(wr&268435455)&&!(es&268435455)||zn($e,Fe)}function Hi(e,t){var n=te;te|=2;var r=Hf();($e!==e||Fe!==t)&&(vn=null,pr(e,t));do try{nv();break}catch(a){$f(e,a)}while(!0);if(Id(),te=n,Mi.current=r,_e!==null)throw Error(N(261));return $e=null,Fe=0,Oe}function nv(){for(;_e!==null;)jf(_e)}function rv(){for(;_e!==null&&!_m();)jf(_e)}function jf(e){var t=Bf(e.alternate,e,bt);e.memoizedProps=e.pendingProps,t===null?zf(e):_e=t,Kd.current=null}function zf(e){var t=e;do{var n=t.alternate;if(e=t.return,t.flags&32768){if(n=Qg(n,t),n!==null){n.flags&=32767,_e=n;return}if(e!==null)e.flags|=32768,e.subtreeFlags=0,e.deletions=null;else{Oe=6,_e=null;return}}else if(n=Yg(n,t,bt),n!==null){_e=n;return}if(t=t.sibling,t!==null){_e=t;return}_e=t=e}while(t!==null);Oe===0&&(Oe=5)}function lr(e,t,n){var r=re,a=$t.transition;try{$t.transition=null,re=1,av(e,t,n,r)}finally{$t.transition=a,re=r}return null}function av(e,t,n,r){do aa();while(Bn!==null);if(te&6)throw Error(N(327));n=e.finishedWork;var a=e.finishedLanes;if(n===null)return null;if(e.finishedWork=null,e.finishedLanes=0,n===e.current)throw Error(N(177));e.callbackNode=null,e.callbackPriority=0;var o=n.lanes|n.childLanes;if(Hm(e,o),e===$e&&(_e=$e=null,Fe=0),!(n.subtreeFlags&2064)&&!(n.flags&2064)||Wo||(Wo=!0,Wf(wi,function(){return aa(),null})),o=(n.flags&15990)!==0,n.subtreeFlags&15990||o){o=$t.transition,$t.transition=null;var i=re;re=1;var l=te;te|=4,Kd.current=null,Zg(e,n),If(n,e),Sg(Tl),bi=!!Sl,Tl=Sl=null,e.current=n,Jg(n),Nm(),te=l,re=i,$t.transition=o}else e.current=n;if(Wo&&(Wo=!1,Bn=e,$i=a),o=e.pendingLanes,o===0&&(Xn=null),Pm(n.stateNode),mt(e,Se()),t!==null)for(r=e.onRecoverableError,n=0;n<t.length;n++)a=t[n],r(a.value,{componentStack:a.stack,digest:a.digest});if(Di)throw Di=!1,e=Vl,Vl=null,e;return $i&1&&e.tag!==0&&aa(),o=e.pendingLanes,o&1?e===Gl?Qa++:(Qa=0,Gl=e):Qa=0,nr(),null}function aa(){if(Bn!==null){var e=wp($i),t=$t.transition,n=re;try{if($t.transition=null,re=16>e?16:e,Bn===null)var r=!1;else{if(e=Bn,Bn=null,$i=0,te&6)throw Error(N(331));var a=te;for(te|=4,D=e.current;D!==null;){var o=D,i=o.child;if(D.flags&16){var l=o.deletions;if(l!==null){for(var d=0;d<l.length;d++){var u=l[d];for(D=u;D!==null;){var g=D;switch(g.tag){case 0:case 11:case 15:Xa(8,g,o)}var x=g.child;if(x!==null)x.return=g,D=x;else for(;D!==null;){g=D;var w=g.sibling,E=g.return;if(Lf(g),g===u){D=null;break}if(w!==null){w.return=E,D=w;break}D=E}}}var R=o.alternate;if(R!==null){var C=R.child;if(C!==null){R.child=null;do{var j=C.sibling;C.sibling=null,C=j}while(C!==null)}}D=o}}if(o.subtreeFlags&2064&&i!==null)i.return=o,D=i;else e:for(;D!==null;){if(o=D,o.flags&2048)switch(o.tag){case 0:case 11:case 15:Xa(9,o,o.return)}var h=o.sibling;if(h!==null){h.return=o.return,D=h;break e}D=o.return}}var p=e.current;for(D=p;D!==null;){i=D;var f=i.child;if(i.subtreeFlags&2064&&f!==null)f.return=i,D=f;else e:for(i=p;D!==null;){if(l=D,l.flags&2048)try{switch(l.tag){case 0:case 11:case 15:Ji(9,l)}}catch(y){Ee(l,l.return,y)}if(l===i){D=null;break e}var m=l.sibling;if(m!==null){m.return=l.return,D=m;break e}D=l.return}}if(te=a,nr(),hn&&typeof hn.onPostCommitFiberRoot=="function")try{hn.onPostCommitFiberRoot(Vi,e)}catch{}r=!0}return r}finally{re=n,$t.transition=t}}return!1}function Sh(e,t,n){t=ua(n,t),t=yf(e,t,1),e=Kn(e,t,1),t=et(),e!==null&&(ko(e,1,t),mt(e,t))}function Ee(e,t,n){if(e.tag===3)Sh(e,e,n);else for(;t!==null;){if(t.tag===3){Sh(t,e,n);break}else if(t.tag===1){var r=t.stateNode;if(typeof t.type.getDerivedStateFromError=="function"||typeof r.componentDidCatch=="function"&&(Xn===null||!Xn.has(r))){e=ua(n,e),e=bf(t,e,1),t=Kn(t,e,1),e=et(),t!==null&&(ko(t,1,e),mt(t,e));break}}t=t.return}}function ov(e,t,n){var r=e.pingCache;r!==null&&r.delete(t),t=et(),e.pingedLanes|=e.suspendedLanes&n,$e===e&&(Fe&n)===n&&(Oe===4||Oe===3&&(Fe&130023424)===Fe&&500>Se()-Yd?pr(e,0):Xd|=n),mt(e,t)}function Ff(e,t){t===0&&(e.mode&1?(t=Oo,Oo<<=1,!(Oo&130023424)&&(Oo=4194304)):t=1);var n=et();e=Rn(e,t),e!==null&&(ko(e,t,n),mt(e,n))}function iv(e){var t=e.memoizedState,n=0;t!==null&&(n=t.retryLane),Ff(e,n)}function sv(e,t){var n=0;switch(e.tag){case 13:var r=e.stateNode,a=e.memoizedState;a!==null&&(n=a.retryLane);break;case 19:r=e.stateNode;break;default:throw Error(N(314))}r!==null&&r.delete(t),Ff(e,n)}var Bf;Bf=function(e,t,n){if(e!==null)if(e.memoizedProps!==t.pendingProps||pt.current)ut=!0;else{if(!(e.lanes&n)&&!(t.flags&128))return ut=!1,Xg(e,t,n);ut=!!(e.flags&131072)}else ut=!1,fe&&t.flags&1048576&&Vp(t,_i,t.index);switch(t.lanes=0,t.tag){case 2:var r=t.type;si(e,t),e=t.pendingProps;var a=la(t,Qe.current);ra(t,n),a=Bd(null,t,r,e,a,n);var o=Wd();return t.flags|=1,typeof a=="object"&&a!==null&&typeof a.render=="function"&&a.$$typeof===void 0?(t.tag=1,t.memoizedState=null,t.updateQueue=null,ft(r)?(o=!0,Ci(t)):o=!1,t.memoizedState=a.state!==null&&a.state!==void 0?a.state:null,$d(t),a.updater=Zi,t.stateNode=a,a._reactInternals=t,Il(t,r,e,n),t=$l(null,t,r,!0,o,n)):(t.tag=0,fe&&o&&Ad(t),Je(null,t,a,n),t=t.child),t;case 16:r=t.elementType;e:{switch(si(e,t),e=t.pendingProps,a=r._init,r=a(r._payload),t.type=r,a=t.tag=dv(r),e=Kt(r,e),a){case 0:t=Dl(null,t,r,e,n);break e;case 1:t=fh(null,t,r,e,n);break e;case 11:t=uh(null,t,r,e,n);break e;case 14:t=ph(null,t,r,Kt(r.type,e),n);break e}throw Error(N(306,r,""))}return t;case 0:return r=t.type,a=t.pendingProps,a=t.elementType===r?a:Kt(r,a),Dl(e,t,r,a,n);case 1:return r=t.type,a=t.pendingProps,a=t.elementType===r?a:Kt(r,a),fh(e,t,r,a,n);case 3:e:{if(Tf(t),e===null)throw Error(N(387));r=t.pendingProps,o=t.memoizedState,a=o.element,qp(e,t),Li(t,r,null,n);var i=t.memoizedState;if(r=i.element,o.isDehydrated)if(o={element:r,isDehydrated:!1,cache:i.cache,pendingSuspenseBoundaries:i.pendingSuspenseBoundaries,transitions:i.transitions},t.updateQueue.baseState=o,t.memoizedState=o,t.flags&256){a=ua(Error(N(423)),t),t=mh(e,t,r,n,a);break e}else if(r!==a){a=ua(Error(N(424)),t),t=mh(e,t,r,n,a);break e}else for(St=Gn(t.stateNode.containerInfo.firstChild),Tt=t,fe=!0,Yt=null,n=Yp(t,null,r,n),t.child=n;n;)n.flags=n.flags&-3|4096,n=n.sibling;else{if(da(),r===a){t=_n(e,t,n);break e}Je(e,t,r,n)}t=t.child}return t;case 5:return Zp(t),e===null&&Ll(t),r=t.type,a=t.pendingProps,o=e!==null?e.memoizedProps:null,i=a.children,Cl(r,a)?i=null:o!==null&&Cl(r,o)&&(t.flags|=32),Sf(e,t),Je(e,t,i,n),t.child;case 6:return e===null&&Ll(t),null;case 13:return Cf(e,t,n);case 4:return Hd(t,t.stateNode.containerInfo),r=t.pendingProps,e===null?t.child=ca(t,null,r,n):Je(e,t,r,n),t.child;case 11:return r=t.type,a=t.pendingProps,a=t.elementType===r?a:Kt(r,a),uh(e,t,r,a,n);case 7:return Je(e,t,t.pendingProps,n),t.child;case 8:return Je(e,t,t.pendingProps.children,n),t.child;case 12:return Je(e,t,t.pendingProps.children,n),t.child;case 10:e:{if(r=t.type._context,a=t.pendingProps,o=t.memoizedProps,i=a.value,ce(Ni,r._currentValue),r._currentValue=i,o!==null)if(tn(o.value,i)){if(o.children===a.children&&!pt.current){t=_n(e,t,n);break e}}else for(o=t.child,o!==null&&(o.return=t);o!==null;){var l=o.dependencies;if(l!==null){i=o.child;for(var d=l.firstContext;d!==null;){if(d.context===r){if(o.tag===1){d=Sn(-1,n&-n),d.tag=2;var u=o.updateQueue;if(u!==null){u=u.shared;var g=u.pending;g===null?d.next=d:(d.next=g.next,g.next=d),u.pending=d}}o.lanes|=n,d=o.alternate,d!==null&&(d.lanes|=n),Pl(o.return,n,t),l.lanes|=n;break}d=d.next}}else if(o.tag===10)i=o.type===t.type?null:o.child;else if(o.tag===18){if(i=o.return,i===null)throw Error(N(341));i.lanes|=n,l=i.alternate,l!==null&&(l.lanes|=n),Pl(i,n,t),i=o.sibling}else i=o.child;if(i!==null)i.return=o;else for(i=o;i!==null;){if(i===t){i=null;break}if(o=i.sibling,o!==null){o.return=i.return,i=o;break}i=i.return}o=i}Je(e,t,a.children,n),t=t.child}return t;case 9:return a=t.type,r=t.pendingProps.children,ra(t,n),a=Ht(a),r=r(a),t.flags|=1,Je(e,t,r,n),t.child;case 14:return r=t.type,a=Kt(r,t.pendingProps),a=Kt(r.type,a),ph(e,t,r,a,n);case 15:return kf(e,t,t.type,t.pendingProps,n);case 17:return r=t.type,a=t.pendingProps,a=t.elementType===r?a:Kt(r,a),si(e,t),t.tag=1,ft(r)?(e=!0,Ci(t)):e=!1,ra(t,n),wf(t,r,a),Il(t,r,a,n),$l(null,t,r,!0,e,n);case 19:return Rf(e,t,n);case 22:return Ef(e,t,n)}throw Error(N(156,t.tag))};function Wf(e,t){return mp(e,t)}function lv(e,t,n,r){this.tag=e,this.key=n,this.sibling=this.child=this.return=this.stateNode=this.type=this.elementType=null,this.index=0,this.ref=null,this.pendingProps=t,this.dependencies=this.memoizedState=this.updateQueue=this.memoizedProps=null,this.mode=r,this.subtreeFlags=this.flags=0,this.deletions=null,this.childLanes=this.lanes=0,this.alternate=null}function Dt(e,t,n,r){return new lv(e,t,n,r)}function Jd(e){return e=e.prototype,!(!e||!e.isReactComponent)}function dv(e){if(typeof e=="function")return Jd(e)?1:0;if(e!=null){if(e=e.$$typeof,e===xd)return 11;if(e===wd)return 14}return 2}function Qn(e,t){var n=e.alternate;return n===null?(n=Dt(e.tag,t,e.key,e.mode),n.elementType=e.elementType,n.type=e.type,n.stateNode=e.stateNode,n.alternate=e,e.alternate=n):(n.pendingProps=t,n.type=e.type,n.flags=0,n.subtreeFlags=0,n.deletions=null),n.flags=e.flags&14680064,n.childLanes=e.childLanes,n.lanes=e.lanes,n.child=e.child,n.memoizedProps=e.memoizedProps,n.memoizedState=e.memoizedState,n.updateQueue=e.updateQueue,t=e.dependencies,n.dependencies=t===null?null:{lanes:t.lanes,firstContext:t.firstContext},n.sibling=e.sibling,n.index=e.index,n.ref=e.ref,n}function ci(e,t,n,r,a,o){var i=2;if(r=e,typeof e=="function")Jd(e)&&(i=1);else if(typeof e=="string")i=5;else e:switch(e){case Fr:return fr(n.children,a,o,t);case vd:i=8,a|=8;break;case al:return e=Dt(12,n,t,a|2),e.elementType=al,e.lanes=o,e;case ol:return e=Dt(13,n,t,a),e.elementType=ol,e.lanes=o,e;case il:return e=Dt(19,n,t,a),e.elementType=il,e.lanes=o,e;case Zu:return ts(n,a,o,t);default:if(typeof e=="object"&&e!==null)switch(e.$$typeof){case Qu:i=10;break e;case qu:i=9;break e;case xd:i=11;break e;case wd:i=14;break e;case Dn:i=16,r=null;break e}throw Error(N(130,e==null?e:typeof e,""))}return t=Dt(i,n,t,a),t.elementType=e,t.type=r,t.lanes=o,t}function fr(e,t,n,r){return e=Dt(7,e,r,t),e.lanes=n,e}function ts(e,t,n,r){return e=Dt(22,e,r,t),e.elementType=Zu,e.lanes=n,e.stateNode={isHidden:!1},e}function $s(e,t,n){return e=Dt(6,e,null,t),e.lanes=n,e}function Hs(e,t,n){return t=Dt(4,e.children!==null?e.children:[],e.key,t),t.lanes=n,t.stateNode={containerInfo:e.containerInfo,pendingChildren:null,implementation:e.implementation},t}function cv(e,t,n,r,a){this.tag=t,this.containerInfo=e,this.finishedWork=this.pingCache=this.current=this.pendingChildren=null,this.timeoutHandle=-1,this.callbackNode=this.pendingContext=this.context=null,this.callbackPriority=0,this.eventTimes=xs(0),this.expirationTimes=xs(-1),this.entangledLanes=this.finishedLanes=this.mutableReadLanes=this.expiredLanes=this.pingedLanes=this.suspendedLanes=this.pendingLanes=0,this.entanglements=xs(0),this.identifierPrefix=r,this.onRecoverableError=a,this.mutableSourceEagerHydrationData=null}function ec(e,t,n,r,a,o,i,l,d){return e=new cv(e,t,n,l,d),t===1?(t=1,o===!0&&(t|=8)):t=0,o=Dt(3,null,null,t),e.current=o,o.stateNode=e,o.memoizedState={element:r,isDehydrated:n,cache:null,transitions:null,pendingSuspenseBoundaries:null},$d(o),e}function hv(e,t,n){var r=3<arguments.length&&arguments[3]!==void 0?arguments[3]:null;return{$$typeof:zr,key:r==null?null:""+r,children:e,containerInfo:t,implementation:n}}function Uf(e){if(!e)return Zn;e=e._reactInternals;e:{if(kr(e)!==e||e.tag!==1)throw Error(N(170));var t=e;do{switch(t.tag){case 3:t=t.stateNode.context;break e;case 1:if(ft(t.type)){t=t.stateNode.__reactInternalMemoizedMergedChildContext;break e}}t=t.return}while(t!==null);throw Error(N(171))}if(e.tag===1){var n=e.type;if(ft(n))return Wp(e,n,t)}return t}function Vf(e,t,n,r,a,o,i,l,d){return e=ec(n,r,!0,e,a,o,i,l,d),e.context=Uf(null),n=e.current,r=et(),a=Yn(n),o=Sn(r,a),o.callback=t??null,Kn(n,o,a),e.current.lanes=a,ko(e,a,r),mt(e,r),e}function ns(e,t,n,r){var a=t.current,o=et(),i=Yn(a);return n=Uf(n),t.context===null?t.context=n:t.pendingContext=n,t=Sn(o,i),t.payload={element:e},r=r===void 0?null:r,r!==null&&(t.callback=r),e=Kn(a,t,i),e!==null&&(en(e,a,i,o),ai(e,a,i)),i}function ji(e){if(e=e.current,!e.child)return null;switch(e.child.tag){case 5:return e.child.stateNode;default:return e.child.stateNode}}function Th(e,t){if(e=e.memoizedState,e!==null&&e.dehydrated!==null){var n=e.retryLane;e.retryLane=n!==0&&n<t?n:t}}function tc(e,t){Th(e,t),(e=e.alternate)&&Th(e,t)}function uv(){return null}var Gf=typeof reportError=="function"?reportError:function(e){console.error(e)};function nc(e){this._internalRoot=e}rs.prototype.render=nc.prototype.render=function(e){var t=this._internalRoot;if(t===null)throw Error(N(409));ns(e,t,null,null)};rs.prototype.unmount=nc.prototype.unmount=function(){var e=this._internalRoot;if(e!==null){this._internalRoot=null;var t=e.containerInfo;yr(function(){ns(null,e,null,null)}),t[Cn]=null}};function rs(e){this._internalRoot=e}rs.prototype.unstable_scheduleHydration=function(e){if(e){var t=kp();e={blockedOn:null,target:e,priority:t};for(var n=0;n<jn.length&&t!==0&&t<jn[n].priority;n++);jn.splice(n,0,e),n===0&&Sp(e)}};function rc(e){return!(!e||e.nodeType!==1&&e.nodeType!==9&&e.nodeType!==11)}function as(e){return!(!e||e.nodeType!==1&&e.nodeType!==9&&e.nodeType!==11&&(e.nodeType!==8||e.nodeValue!==" react-mount-point-unstable "))}function Ch(){}function pv(e,t,n,r,a){if(a){if(typeof r=="function"){var o=r;r=function(){var u=ji(i);o.call(u)}}var i=Vf(t,r,e,0,null,!1,!1,"",Ch);return e._reactRootContainer=i,e[Cn]=i.current,lo(e.nodeType===8?e.parentNode:e),yr(),i}for(;a=e.lastChild;)e.removeChild(a);if(typeof r=="function"){var l=r;r=function(){var u=ji(d);l.call(u)}}var d=ec(e,0,!1,null,null,!1,!1,"",Ch);return e._reactRootContainer=d,e[Cn]=d.current,lo(e.nodeType===8?e.parentNode:e),yr(function(){ns(t,d,n,r)}),d}function os(e,t,n,r,a){var o=n._reactRootContainer;if(o){var i=o;if(typeof a=="function"){var l=a;a=function(){var d=ji(i);l.call(d)}}ns(t,i,e,a)}else i=pv(n,t,e,a,r);return ji(i)}yp=function(e){switch(e.tag){case 3:var t=e.stateNode;if(t.current.memoizedState.isDehydrated){var n=Ma(t.pendingLanes);n!==0&&(kd(t,n|1),mt(t,Se()),!(te&6)&&(pa=Se()+500,nr()))}break;case 13:yr(function(){var r=Rn(e,1);if(r!==null){var a=et();en(r,e,1,a)}}),tc(e,1)}};Ed=function(e){if(e.tag===13){var t=Rn(e,134217728);if(t!==null){var n=et();en(t,e,134217728,n)}tc(e,134217728)}};bp=function(e){if(e.tag===13){var t=Yn(e),n=Rn(e,t);if(n!==null){var r=et();en(n,e,t,r)}tc(e,t)}};kp=function(){return re};Ep=function(e,t){var n=re;try{return re=e,t()}finally{re=n}};gl=function(e,t,n){switch(t){case"input":if(dl(e,n),t=n.name,n.type==="radio"&&t!=null){for(n=e;n.parentNode;)n=n.parentNode;for(n=n.querySelectorAll("input[name="+JSON.stringify(""+t)+'][type="radio"]'),t=0;t<n.length;t++){var r=n[t];if(r!==e&&r.form===e.form){var a=Yi(r);if(!a)throw Error(N(90));ep(r),dl(r,a)}}}break;case"textarea":np(e,n);break;case"select":t=n.value,t!=null&&Jr(e,!!n.multiple,t,!1)}};dp=Qd;cp=yr;var fv={usingClientEntryPoint:!1,Events:[So,Vr,Yi,sp,lp,Qd]},Sa={findFiberByHostInstance:cr,bundleType:0,version:"18.3.1",rendererPackageName:"react-dom"},mv={bundleType:Sa.bundleType,version:Sa.version,rendererPackageName:Sa.rendererPackageName,rendererConfig:Sa.rendererConfig,overrideHookState:null,overrideHookStateDeletePath:null,overrideHookStateRenamePath:null,overrideProps:null,overridePropsDeletePath:null,overridePropsRenamePath:null,setErrorHandler:null,setSuspenseHandler:null,scheduleUpdate:null,currentDispatcherRef:An.ReactCurrentDispatcher,findHostInstanceByFiber:function(e){return e=pp(e),e===null?null:e.stateNode},findFiberByHostInstance:Sa.findFiberByHostInstance||uv,findHostInstancesForRefresh:null,scheduleRefresh:null,scheduleRoot:null,setRefreshHandler:null,getCurrentFiber:null,reconcilerVersion:"18.3.1-next-f1338f8080-20240426"};if(typeof __REACT_DEVTOOLS_GLOBAL_HOOK__<"u"){var Uo=__REACT_DEVTOOLS_GLOBAL_HOOK__;if(!Uo.isDisabled&&Uo.supportsFiber)try{Vi=Uo.inject(mv),hn=Uo}catch{}}Rt.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED=fv;Rt.createPortal=function(e,t){var n=2<arguments.length&&arguments[2]!==void 0?arguments[2]:null;if(!rc(t))throw Error(N(200));return hv(e,t,null,n)};Rt.createRoot=function(e,t){if(!rc(e))throw Error(N(299));var n=!1,r="",a=Gf;return t!=null&&(t.unstable_strictMode===!0&&(n=!0),t.identifierPrefix!==void 0&&(r=t.identifierPrefix),t.onRecoverableError!==void 0&&(a=t.onRecoverableError)),t=ec(e,1,!1,null,null,n,!1,r,a),e[Cn]=t.current,lo(e.nodeType===8?e.parentNode:e),new nc(t)};Rt.findDOMNode=function(e){if(e==null)return null;if(e.nodeType===1)return e;var t=e._reactInternals;if(t===void 0)throw typeof e.render=="function"?Error(N(188)):(e=Object.keys(e).join(","),Error(N(268,e)));return e=pp(t),e=e===null?null:e.stateNode,e};Rt.flushSync=function(e){return yr(e)};Rt.hydrate=function(e,t,n){if(!as(t))throw Error(N(200));return os(null,e,t,!0,n)};Rt.hydrateRoot=function(e,t,n){if(!rc(e))throw Error(N(405));var r=n!=null&&n.hydratedSources||null,a=!1,o="",i=Gf;if(n!=null&&(n.unstable_strictMode===!0&&(a=!0),n.identifierPrefix!==void 0&&(o=n.identifierPrefix),n.onRecoverableError!==void 0&&(i=n.onRecoverableError)),t=Vf(t,null,e,1,n??null,a,!1,o,i),e[Cn]=t.current,lo(e),r)for(e=0;e<r.length;e++)n=r[e],a=n._getVersion,a=a(n._source),t.mutableSourceEagerHydrationData==null?t.mutableSourceEagerHydrationData=[n,a]:t.mutableSourceEagerHydrationData.push(n,a);return new rs(t)};Rt.render=function(e,t,n){if(!as(t))throw Error(N(200));return os(null,e,t,!1,n)};Rt.unmountComponentAtNode=function(e){if(!as(e))throw Error(N(40));return e._reactRootContainer?(yr(function(){os(null,null,e,!1,function(){e._reactRootContainer=null,e[Cn]=null})}),!0):!1};Rt.unstable_batchedUpdates=Qd;Rt.unstable_renderSubtreeIntoContainer=function(e,t,n,r){if(!as(n))throw Error(N(200));if(e==null||e._reactInternals===void 0)throw Error(N(38));return os(e,t,n,!1,r)};Rt.version="18.3.1-next-f1338f8080-20240426";function Kf(){if(!(typeof __REACT_DEVTOOLS_GLOBAL_HOOK__>"u"||typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE!="function"))try{__REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(Kf)}catch(e){console.error(e)}}Kf(),Gu.exports=Rt;var gv=Gu.exports,Xf,Rh=gv;Xf=Rh.createRoot,Rh.hydrateRoot;const xo=10000n,vv=350n,_h=xo-vv,Et=100000n,zi=1,wn=20,ac=["easy","medium","hard"],Fi="easy",Qt={easy:[{id:"dud",cls:"standard",multiplierBps:0n,weight:40000n},{id:"q25",cls:"standard",multiplierBps:2500n,weight:17000n},{id:"h50",cls:"standard",multiplierBps:5000n,weight:16000n},{id:"x1",cls:"standard",multiplierBps:10000n,weight:14000n},{id:"x15",cls:"standard",multiplierBps:15000n,weight:5000n},{id:"x2",cls:"standard",multiplierBps:20000n,weight:2200n},{id:"x3",cls:"standard",multiplierBps:30000n,weight:800n},{id:"g5",cls:"gold",multiplierBps:50000n,weight:2119n},{id:"g8",cls:"gold",multiplierBps:80000n,weight:1300n},{id:"g12",cls:"gold",multiplierBps:120000n,weight:810n},{id:"g20",cls:"gold",multiplierBps:200000n,weight:450n},{id:"g35",cls:"gold",multiplierBps:350000n,weight:201n},{id:"g60",cls:"gold",multiplierBps:600000n,weight:70n},{id:"g100",cls:"gold",multiplierBps:1000000n,weight:50n}],medium:[{id:"dud",cls:"standard",multiplierBps:0n,weight:52000n},{id:"h50",cls:"standard",multiplierBps:5000n,weight:17000n},{id:"x1",cls:"standard",multiplierBps:10000n,weight:15000n},{id:"x2",cls:"standard",multiplierBps:20000n,weight:8000n},{id:"x4",cls:"standard",multiplierBps:40000n,weight:4000n},{id:"g5",cls:"gold",multiplierBps:50000n,weight:2150n},{id:"g8",cls:"gold",multiplierBps:80000n,weight:645n},{id:"g15",cls:"gold",multiplierBps:150000n,weight:1000n},{id:"g40",cls:"gold",multiplierBps:400000n,weight:196n},{id:"g250",cls:"gold",multiplierBps:2500000n,weight:9n}],hard:[{id:"dud",cls:"standard",multiplierBps:0n,weight:65000n},{id:"h50",cls:"standard",multiplierBps:5000n,weight:14000n},{id:"x1",cls:"standard",multiplierBps:10000n,weight:10000n},{id:"x25",cls:"standard",multiplierBps:25000n,weight:5500n},{id:"x6",cls:"standard",multiplierBps:60000n,weight:3000n},{id:"g10",cls:"gold",multiplierBps:100000n,weight:1593n},{id:"g20",cls:"gold",multiplierBps:200000n,weight:241n},{id:"g25",cls:"gold",multiplierBps:250000n,weight:600n},{id:"g100",cls:"gold",multiplierBps:1000000n,weight:60n},{id:"g1000",cls:"gold",multiplierBps:10000000n,weight:6n}]},xv={easy:[["dud","standard",0n,40000n],["q25","standard",2500n,17000n],["h50","standard",5000n,16000n],["x1","standard",10000n,14000n],["x15","standard",15000n,5000n],["x2","standard",20000n,2200n],["x3","standard",30000n,800n],["g5","gold",50000n,2119n],["g8","gold",80000n,1300n],["g12","gold",120000n,810n],["g20","gold",200000n,450n],["g35","gold",350000n,201n],["g60","gold",600000n,70n],["g100","gold",1000000n,50n]],medium:[["dud","standard",0n,52000n],["h50","standard",5000n,17000n],["x1","standard",10000n,15000n],["x2","standard",20000n,8000n],["x4","standard",40000n,4000n],["g5","gold",50000n,2150n],["g8","gold",80000n,645n],["g15","gold",150000n,1000n],["g40","gold",400000n,196n],["g250","gold",2500000n,9n]],hard:[["dud","standard",0n,65000n],["h50","standard",5000n,14000n],["x1","standard",10000n,10000n],["x25","standard",25000n,5500n],["x6","standard",60000n,3000n],["g10","gold",100000n,1593n],["g20","gold",200000n,241n],["g25","gold",250000n,600n],["g100","gold",1000000n,60n],["g1000","gold",10000000n,6n]]},hi={easy:Qt.easy.filter(e=>e.cls==="gold").reduce((e,t)=>e+t.weight,0n),medium:Qt.medium.filter(e=>e.cls==="gold").reduce((e,t)=>e+t.weight,0n),hard:Qt.hard.filter(e=>e.cls==="gold").reduce((e,t)=>e+t.weight,0n)},mr={easy:Number(Et/hi.easy),medium:Number(Et/hi.medium),hard:Number(Et/hi.hard)},Zt={easy:Qt.easy[Qt.easy.length-1].multiplierBps,medium:Qt.medium[Qt.medium.length-1].multiplierBps,hard:Qt.hard[Qt.hard.length-1].multiplierBps};function $a(e,t=Fi){if(e<0n||e>=Et)throw new Error(`vending: roll ${e} out of band [0, ${Et})`);let n=0n;for(const r of Qt[t])if(n+=r.weight,e<n)return r;throw new Error("vending: prize table walk fell through")}function wo(e,t){if(e<0n)throw new Error("vending: wager cannot be negative");if(t<0n)throw new Error("vending: multiplier bps cannot be negative");return e*t/xo}function wv(e,t){if(e<=0n)throw new Error("vending: total wager must be positive");if(t<0n)throw new Error("vending: total payout cannot be negative");return t*xo/e}function qt(e){if(e<0n)return"0.00x";const t=e/xo,n=e%xo/100n;return`${t}.${n.toString().padStart(2,"0")}x`}function ve(e){const t=e<0n,n=t?-e:e,r=n/1000000n,a=(n%1000000n/10000n).toString().padStart(2,"0");return`${t?"-":""}${r}.${a}`}function yv(){for(const e of ac){const t=Qt[e],n=xv[e];if(t.length!==n.length)throw new Error(`vending math drift (${e}): table length mismatch`);for(let i=0;i<t.length;i++){const l=t[i],[d,u,g,x]=n[i];if(l.id!==d||l.cls!==u||l.multiplierBps!==g||l.weight!==x)throw new Error(`vending math drift (${e}): row ${i} (${l.id}) ≠ golden (${d})`)}let r=0n,a=0n;for(const i of t)r+=i.weight,a+=i.weight*i.multiplierBps;if(r!==Et)throw new Error(`vending math drift (${e}): Σ weights ${r} ≠ ${Et}`);if(a!==_h*Et)throw new Error(`vending RTP drift (${e}): Σ w·v = ${a} ≠ ${_h*Et}`);const o=Et-hi[e];if($a(0n,e).id!=="dud")throw new Error(`vending drift (${e}): roll 0 ≠ dud`);if($a(Et-1n,e).multiplierBps!==Zt[e])throw new Error(`vending drift (${e}): last roll ≠ top row`);if($a(o,e).cls!=="gold")throw new Error(`vending drift (${e}): roll ${o} not gold`);if($a(o-1n,e).cls!=="standard")throw new Error(`vending drift (${e}): roll ${o-1n} not standard`)}if(mr.easy!==20||mr.medium!==25||mr.hard!==40)throw new Error("vending drift: tier gold odds ladder changed");if(Zt.easy!==1000000n||Zt.medium!==2500000n||Zt.hard!==10000000n)throw new Error("vending drift: tier max-multiplier ladder changed");if(wo(10000000n,2500n)!==2500000n)throw new Error("vending settle drift: 10 USDC × 0.25× ≠ 2.50 USDC");if(wo(333333n,2500n)!==83333n)throw new Error("vending settle drift: floor(333333 × 2500 / 10000) ≠ 83333")}yv();const Hn=520,Pr=760,Yl=780,bv=Yl/Hn,S={x:42,y:18,w:436,h:700,r:20},G={x:66,y:40,w:388,h:58},P={x:74,y:118,w:372,h:400},Or=[208,308,408,508],Ir=[118,186,254,322,390],Mr=Or.length*Ir.length,kv=Mr,Tr=46,kt=58,H={x:150,y:628,w:220,h:64},Nh=68,Ah=92,Ev=240,Lh=2600,Dr=["A","B","C","D"],yn=5;function Ql(e){return`${Dr[Math.floor(e/yn)]??"?"}${e%yn+1}`}const gn=380,Ha=240,ql=90,Yf=170,Ta=90,js=110,Ph=[{dx:-58,dy:13,rot:82},{dx:22,dy:15,rot:-76},{dx:74,dy:11,rot:68},{dx:-16,dy:6,rot:-58},{dx:-62,dy:-2,rot:-78},{dx:42,dy:-3,rot:84},{dx:-4,dy:-9,rot:-68},{dx:28,dy:-15,rot:62},{dx:-38,dy:-17,rot:-84},{dx:6,dy:-21,rot:74},{dx:-76,dy:8,rot:-64},{dx:58,dy:12,rot:78},{dx:-28,dy:14,rot:70},{dx:12,dy:-2,rot:-82},{dx:-50,dy:-12,rot:66},{dx:66,dy:-8,rot:-70},{dx:34,dy:-20,rot:-60},{dx:-12,dy:-24,rot:80},{dx:-60,dy:-22,rot:-72},{dx:48,dy:-24,rot:64}],Sv=2745.91/444.31,zs=30,Tv=34,Vo=120,Cv=.16,Fs=gn+Ha+ql+Yf,Rv=420,Y={bodyEdge:"#C2B8A6",headerBg:"#0b0e13",neon:"#00F0FF",ink:"#0D0F15",glassBg:"#10141b",glassEdge:"#2a313c",shelf:"#8f98a4",coil:"#aab3bf",packBody:"#2b5e74",packEdge:"#1d4356",packEmblem:"#f0b542",goldBody:"#f0b542",goldEdge:"#b07f22",goldEmblem:"#7a5510",trayLip:"#9aa3af",flapTop:"#d7dce3",flapBottom:"#a7b0bc",floorShadow:"rgba(0,0,0,0.35)"};function Go(e){let t=e>>>0;return()=>{t|=0,t=t+1831565813|0;let n=Math.imul(t^t>>>15,1|t);return n=n+Math.imul(n^n>>>7,61|n)^n,((n^n>>>14)>>>0)/4294967296}}const _v=[{x:55,y:44,t:"spark-burst",s:.9,r:-10,a:.82,band:"headerFlank"},{x:61,y:76,t:"hex-pip",s:.9,r:14,a:.82,band:"headerFlank"},{x:56,y:106,t:"orbit-ring",s:.9,r:-6,a:.82,band:"headerFlank"},{x:54,y:225,t:"sparkle-diamond",s:.7,r:8,a:.82,band:"glassFlank"},{x:61,y:392,t:"drop-arc",s:.7,r:-14,a:.82,band:"glassFlank"},{x:57,y:556,t:"coil-loop",s:.9,r:4,a:.82,band:"mechFlank"},{x:54,y:602,t:"stack-tally",s:.9,r:-8,a:.82,band:"mechFlank"},{x:59,y:655,t:"sparkle-diamond",s:1,r:12,a:.82,band:"trayFlank"},{x:56,y:698,t:"hex-pip",s:.9,r:-4,a:.82,band:"trayFlank"},{x:465,y:44,t:"orbit-ring",s:.9,r:10,a:.82,band:"headerFlank"},{x:459,y:76,t:"coil-loop",s:.9,r:-14,a:.82,band:"headerFlank"},{x:463,y:106,t:"hex-pip",s:.9,r:6,a:.82,band:"headerFlank"},{x:466,y:225,t:"stack-tally",s:.7,r:-8,a:.82,band:"glassFlank"},{x:460,y:392,t:"sparkle-diamond",s:.7,r:14,a:.82,band:"glassFlank"},{x:464,y:556,t:"drop-arc",s:.9,r:-4,a:.82,band:"mechFlank"},{x:461,y:602,t:"spark-burst",s:.9,r:8,a:.82,band:"mechFlank"},{x:458,y:655,t:"coil-loop",s:1,r:-12,a:.82,band:"trayFlank"},{x:462,y:698,t:"orbit-ring",s:.9,r:4,a:.82,band:"trayFlank"},{x:100,y:29,t:"loop-knot",s:.75,r:-8,a:.6,band:"collar"},{x:420,y:30,t:"hex-pip",s:.75,r:12,a:.6,band:"collar"},{x:110,y:108,t:"drop-arc",s:.75,r:6,a:.6,band:"collar"},{x:410,y:108,t:"spark-burst",s:.75,r:-10,a:.6,band:"collar"},{x:104,y:652,t:"sparkle-diamond",s:1,r:-8,a:.82,band:"trayFlank"},{x:416,y:652,t:"spark-burst",s:1,r:6,a:.82,band:"trayFlank"},{x:150,y:705,t:"stack-tally",s:.9,r:-6,a:.82,band:"skirt"},{x:370,y:705,t:"drop-arc",s:.9,r:10,a:.82,band:"skirt"},{x:92,y:703,t:"hex-pip",s:.7,r:8,a:.7,band:"skirt"},{x:428,y:703,t:"coil-loop",s:.7,r:-12,a:.7,band:"skirt"},{x:104,y:533,t:"spark-burst",s:.8,r:12,a:.75,band:"mechFlank"},{x:140,y:534,t:"loop-knot",s:.7,r:-6,a:.75,band:"mechFlank"},{x:382,y:533,t:"orbit-ring",s:.8,r:6,a:.75,band:"mechFlank"},{x:418,y:534,t:"stack-tally",s:.8,r:-10,a:.75,band:"mechFlank"}];function wt(e,t,n,r=!1){const a=n.map(([o,i])=>[o+(t()*2-1)*.8,i+(t()*2-1)*.8]);e.beginPath(),e.moveTo(a[0][0],a[0][1]);for(let o=1;o<a.length;o++){const[i,l]=a[o-1],[d,u]=a[o],g=d-i,x=u-l,w=Math.hypot(g,x)||1,E=(t()*2-1)*1.5;e.quadraticCurveTo((i+d)/2+-x/w*E,(l+u)/2+g/w*E,d,u)}r&&e.closePath()}function Bs(e,t,n=0,r=Math.PI*2){const a=[];for(let o=0;o<=t;o++){const i=n+(r-n)*o/t;a.push([Math.cos(i)*e,Math.sin(i)*e])}return a}function Nv(e,t,n){switch(e.strokeStyle=Y.ink,e.lineWidth=2.2,e.lineJoin="round",e.lineCap="round",t){case"coil-loop":{const r=[];for(let a=0;a<=22;a++){const o=a/22*Math.PI*2*2.5,i=2+5*o/(Math.PI*2*2.5);r.push([Math.cos(o)*i,Math.sin(o)*i])}wt(e,n,r),e.stroke();break}case"hex-pip":{const r=[];for(let a=0;a<6;a++){const o=Math.PI/3*a-Math.PI/6;r.push([Math.cos(o)*5,Math.sin(o)*5])}wt(e,n,r,!0),e.stroke(),wt(e,n,[[5,-3],[7.5,-5]]),e.stroke();break}case"spark-burst":{for(let r=0;r<5;r++){const a=Math.PI*2*r/5-Math.PI/2,o=2,i=r%2===0?7:4.5;wt(e,n,[[Math.cos(a)*o,Math.sin(a)*o],[Math.cos(a)*i,Math.sin(a)*i]]),e.stroke()}break}case"orbit-ring":{wt(e,n,Bs(4,10),!0),e.stroke(),wt(e,n,Bs(6.5,12),!0),e.stroke();for(let r=0;r<3;r++){const a=Math.PI*2*r/3+.5;wt(e,n,[[Math.cos(a)*3,Math.sin(a)*3],[Math.cos(a)*8,Math.sin(a)*8]]),e.stroke()}break}case"sparkle-diamond":{wt(e,n,[[0,-7],[1.6,-1.6],[5.5,0],[1.6,1.6],[0,7],[-1.6,1.6],[-5.5,0],[-1.6,-1.6]],!0),e.fillStyle=Y.goldBody,e.fill(),e.lineWidth=1.8,e.stroke();break}case"drop-arc":{wt(e,n,Bs(6,9,-Math.PI*.7,Math.PI*.45)),e.stroke(),wt(e,n,[[Math.cos(Math.PI*.45)*6,Math.sin(Math.PI*.45)*6],[Math.cos(Math.PI*.45)*6-2.5,Math.sin(Math.PI*.45)*6+1.5]]),e.stroke();break}case"stack-tally":{for(let r=0;r<3;r++){const a=-3.5+r*3.5;wt(e,n,[[a,-4],[a,4]]),e.stroke()}wt(e,n,[[-6,4.5],[6,-4.5]]),e.stroke();break}case"loop-knot":{const r=[];for(let a=0;a<=26;a++){const o=a/26*Math.PI*2;r.push([Math.sin(o)*6.5,Math.sin(o)*Math.cos(o)*7])}wt(e,n,r,!0),e.stroke();break}}}const Av=[[P.x-4,P.y-4,P.w+8,P.h+8],[G.x-4,G.y-4,G.w+8,G.h+8],[S.x+20,544,S.w-40,70],[H.x-6,H.y-8,H.w+12,H.h+36]];function Lv(e,t,n=null){const r=document.createElement("canvas");r.width=Hn*e,r.height=Pr*e;const a=r.getContext("2d");if(a.setTransform(e,0,0,e,0,0),n){a.save(),Ie(a,S.x+3,S.y+3,S.w-6,S.h-6,S.r-3),a.clip();const u=S.w-6,g=S.h-6,x=u/g;let w=0,E=0,R=n.naturalWidth,C=n.naturalHeight;R/C>x?(R=C*x,w=(n.naturalWidth-R)/2):(C=R/x,E=(n.naturalHeight-C)/2),a.drawImage(n,w,E,R,C,S.x+3,S.y+3,u,g),a.fillStyle="rgba(242,238,228,0.16)",a.fillRect(S.x,P.y-8,S.w,P.h+16);for(const p of[113,541,620])a.globalAlpha=.18,a.fillStyle=Y.ink,a.fillRect(S.x+10,p,S.w-20,1),a.globalAlpha=.14,a.fillStyle="#ffffff",a.fillRect(S.x+10,p+1,S.w-20,1);a.globalAlpha=1;const j=a.createLinearGradient(0,S.y+S.h-42,0,S.y+S.h);j.addColorStop(0,"rgba(0,0,0,0)"),j.addColorStop(1,"rgba(0,0,0,0.2)"),a.fillStyle=j,a.fillRect(S.x,S.y+S.h-42,S.w,42),a.restore();const h=Go(777);for(const[p,f]of[[S.x+12,S.y+14],[S.x+S.w-12,S.y+14],[S.x+12,S.y+S.h-14],[S.x+S.w-12,S.y+S.h-14]])a.save(),a.translate(p,f),a.rotate(h()*Math.PI),a.globalAlpha=.55,a.strokeStyle=Y.ink,a.lineWidth=1.2,a.beginPath(),a.arc(0,0,2.6,0,Math.PI*2),a.stroke(),a.beginPath(),a.moveTo(-1.8,0),a.lineTo(1.8,0),a.stroke(),a.restore();return r}a.save(),Ie(a,S.x,S.y,S.w,S.h,S.r),a.clip();const o=(u,g)=>Av.some(([x,w,E,R])=>u>=x&&u<=x+E&&g>=w&&g<=w+R),i=Go(4242);a.fillStyle=Y.ink;for(let u=0;u<420;u++){const g=S.x+i()*S.w,x=S.y+i()*S.h;if(o(g,x))continue;a.globalAlpha=.025+i()*.03;const w=.4+i()*.8;a.fillRect(g,x,w,w)}for(let u=0;u<46;u++){const g=S.x+i()*S.w,x=S.y+i()*S.h;o(g,x)||(a.globalAlpha=.03+i()*.03,a.beginPath(),a.arc(g,x,1+i()*1.4,0,Math.PI*2),a.fill())}a.globalAlpha=1;for(const u of[113,541,620])a.globalAlpha=.12,a.fillStyle=Y.ink,a.fillRect(S.x+10,u,S.w-20,1),a.globalAlpha=.18,a.fillStyle="#ffffff",a.fillRect(S.x+10,u+1,S.w-20,1);a.globalAlpha=1;const l=Go(777);for(const[u,g]of[[S.x+12,S.y+14],[S.x+S.w-12,S.y+14],[S.x+12,S.y+S.h-14],[S.x+S.w-12,S.y+S.h-14]])a.save(),a.translate(u,g),a.rotate(l()*Math.PI),a.globalAlpha=.45,a.strokeStyle=Y.ink,a.lineWidth=1.2,a.beginPath(),a.arc(0,0,2.6,0,Math.PI*2),a.stroke(),a.beginPath(),a.moveTo(-1.8,0),a.lineTo(1.8,0),a.stroke(),a.restore();a.globalAlpha=1,a.fillStyle="rgba(255,255,255,0.35)",a.fillRect(S.x+5,S.y+10,1.5,S.h-20);const d=a.createLinearGradient(0,S.y+S.h-42,0,S.y+S.h);return d.addColorStop(0,"rgba(0,0,0,0)"),d.addColorStop(1,"rgba(0,0,0,0.14)"),a.fillStyle=d,a.fillRect(S.x,S.y+S.h-42,S.w,42),a.restore(),_v.forEach((u,g)=>{if(t&&u.band==="glassFlank")return;const x=Go(g*97+13);a.save(),a.translate(u.x,u.y),a.rotate(u.r*Math.PI/180),a.scale(u.s,u.s),a.globalAlpha=u.a,Nv(a,u.t,x),a.restore()}),r}const Oh={easy:{bodyTop:"#F2EEE4",bodyBottom:"#C9C2B0",bodyEdge:"#C2B8A6",muralSrc:"/skin/mural.png"},medium:{bodyTop:"#c3ccd8",bodyBottom:"#8d99a8",bodyEdge:"#768494",muralSrc:"/skin/mural-storm.png"},hard:{bodyTop:"#33373f",bodyBottom:"#1a1d23",bodyEdge:"#454a54",muralSrc:"/skin/mural-obsidian.png"}},Ws=e=>e<.5?2*e*e:1-(-2*e+2)**2/2,Pv=e=>1+(1.70158+1)*(e-1)**3+1.70158*(e-1)**2,Ko=e=>e<0?0:e>1?1:e;function Ie(e,t,n,r,a,o){e.beginPath(),e.moveTo(t+o,n),e.arcTo(t+r,n,t+r,n+a,o),e.arcTo(t+r,n+a,t,n+a,o),e.arcTo(t,n+a,t,n,o),e.arcTo(t,n,t+r,n,o),e.closePath()}function Cr(e,t,n,r,a=1,o=1,i=0,l=1,d=0,u=null){e.save(),e.translate(t,n),e.rotate(i),e.scale(a,o),e.globalAlpha=l,d>0&&(e.shadowColor=Y.goldBody,e.shadowBlur=18*d);const g=r==="gold"?Y.goldEdge:Y.packEdge;if(u){const C=kt*1.14,j=C*(u.naturalWidth/u.naturalHeight);e.drawImage(u,-j/2,-C/2,j,C),e.restore();return}const x=r==="gold"?Y.goldBody:Y.packBody,w=r==="gold"?Y.goldEmblem:Y.packEmblem,E=e.createLinearGradient(0,-kt/2,0,kt/2);E.addColorStop(0,x),E.addColorStop(1,g),Ie(e,-Tr/2,-kt/2,Tr,kt,7),e.fillStyle=E,e.fill(),e.lineWidth=3,e.strokeStyle=Y.ink,e.stroke(),e.lineWidth=1.5,e.strokeStyle=g,e.stroke(),e.fillStyle="rgba(255,255,255,0.18)",e.fillRect(-Tr/2+3,-kt/2+3,Tr-6,4),e.fillRect(-Tr/2+3,kt/2-7,Tr-6,4),e.beginPath();const R=11;for(let C=0;C<6;C++){const j=Math.PI/3*C-Math.PI/6,h=Math.cos(j)*R,p=Math.sin(j)*R+2;C===0?e.moveTo(h,p):e.lineTo(h,p)}e.closePath(),e.lineWidth=3.5,e.strokeStyle=Y.ink,e.stroke(),e.lineWidth=2.5,e.strokeStyle=w,e.stroke(),e.restore()}function Ov({phaseKind:e,dispensed:t,packCount:n,reducedMotion:r,tier:a,backdrop:o=!1,slotOrder:i,selectedSlots:l,onToggleSlot:d,slotSelectEnabled:u=!1,ledColor:g=Y.neon,marqueeHold:x=!1}){const w=k.useRef(null),E=k.useRef(i);E.current=i;const R=k.useRef({phaseKind:e,packCount:n,reducedMotion:r,tier:a,backdrop:o,marqueeHold:x});R.current={phaseKind:e,packCount:n,reducedMotion:r,tier:a,backdrop:o,marqueeHold:x};const C=k.useRef(null),j=k.useRef([]),h=k.useRef(0),p=k.useRef(0),f=k.useRef(new Set);k.useEffect(()=>{var s;if(t.length===0){j.current=[],h.current=0,f.current=new Set;return}const y=performance.now();for(let T=h.current;T<t.length;T++){const A=t[T],$=(s=E.current)==null?void 0:s[A.packIndex],O=$!=null?$%Mr:A.packIndex%Mr;j.current.push({startedAt:y,cls:A.cls,slot:O}),f.current.add(O)}h.current=t.length},[t]),k.useEffect(()=>{const y=w.current;if(!y)return;const s=y.getContext("2d");if(!s)return;const T=Math.min(2,Math.max(window.devicePixelRatio||1,bv));y.width=Hn*T,y.height=Pr*T;const A=window.matchMedia("(max-width: 480px)").matches,$=new Map,O=new Map;for(const M of["easy","medium","hard"]){const K=new Image;K.onload=()=>{O.delete(M)},K.src=Oh[M].muralSrc,$.set(M,K)}const W=M=>{let K=O.get(M);if(!K){const Ce=$.get(M);K=Lv(T,A,Ce&&Ce.complete&&Ce.naturalWidth>0?Ce:null),O.set(M,K)}return K},be={easy:"/skin/pack-standard-cut.png",medium:"/skin/pack-storm-cut.png",hard:"/skin/pack-obsidian-cut.png"},de=new Map;for(const M of["easy","medium","hard"]){const K=new Image;K.src=be[M],de.set(M,K)}const Te=new Image;Te.src="/skin/pack-gold-cut.png";let rt=!1;const at=new Image;at.onload=()=>{rt=!0},at.src="/skin/swoobz-logo.svg";const gt=M=>M.complete&&M.naturalWidth>0?M:null;let _=0,F=0;const U=M=>{_=requestAnimationFrame(U);const{phaseKind:K,packCount:Ce,reducedMotion:X,tier:Ne,backdrop:oe,marqueeHold:We}=R.current;if(F++,oe&&F>1&&F%24!==0)return;const qe=Oh[Ne],Ae=Y.neon,zt=X||oe;s.setTransform(T,0,0,T,0,0),s.clearRect(0,0,Hn,Pr);const Ft=zt?.5:.5+.5*Math.sin(M/1e3*2*Math.PI*.05);s.save(),s.fillStyle=Y.floorShadow,s.beginPath(),s.ellipse(Hn/2,S.y+S.h+16,S.w/2,16,0,0,Math.PI*2),s.fill(),s.restore(),s.save(),s.shadowColor="rgba(0,0,0,0.5)",s.shadowBlur=26,s.shadowOffsetY=14,s.fillStyle="rgba(6,8,11,0.9)",Ie(s,S.x,S.y,S.w,S.h,S.r),s.fill(),s.restore();const pn=s.createLinearGradient(0,S.y,0,S.y+S.h);if(pn.addColorStop(0,qe.bodyTop),pn.addColorStop(1,qe.bodyBottom),Ie(s,S.x,S.y,S.w,S.h,S.r),s.fillStyle=pn,s.fill(),s.lineWidth=3.5,s.strokeStyle=Y.ink,s.stroke(),s.lineWidth=2,s.strokeStyle=qe.bodyEdge,s.stroke(),s.fillStyle="rgba(0,0,0,0.07)",s.fillRect(S.x+S.w-14,S.y+8,8,S.h-16),s.drawImage(W(Ne),0,0,Hn,Pr),Ie(s,G.x,G.y,G.w,G.h,10),s.fillStyle=Y.headerBg,s.fill(),s.save(),Ie(s,G.x,G.y,G.w,G.h,10),s.lineWidth=2,s.globalAlpha=.5,s.strokeStyle=Y.ink,s.stroke(),s.globalAlpha=.06+.12*Ft,s.lineWidth=10,s.strokeStyle=Ae,s.stroke(),s.globalAlpha=.75+.15*Ft,s.lineWidth=2,s.stroke(),s.restore(),s.save(),s.fillStyle=Ae,s.shadowColor=Ae,s.shadowBlur=6,s.beginPath(),s.arc(G.x+10,G.y+G.h-6,3,0,Math.PI*2),s.arc(G.x+G.w-10,G.y+G.h-6,3,0,Math.PI*2),s.fill(),s.restore(),s.fillStyle=Y.bodyEdge,s.fillRect(G.x+G.w*.28-4,G.y+G.h-3,8,4),s.fillRect(G.x+G.w*.72-4,G.y+G.h-3,8,4),rt){s.save(),Ie(s,G.x+8,G.y+6,G.w-16,G.h-12,8),s.clip(),s.shadowColor=Ae,s.shadowBlur=5+5*Ft;const V=zs*Sv,I=G.y+(G.h-zs)/2;if(s.drawImage(at,G.x+(G.w-V)/2,I,V,zs),!zt&&!We){C.current===null&&(C.current=M);const it=G.w+Vo,Ge=(M-C.current)/1e3*Tv%it,ie=G.x-Vo+Ge,ke=s.createLinearGradient(ie,0,ie+Vo,0);ke.addColorStop(0,"rgba(255,255,255,0)"),ke.addColorStop(.5,`rgba(255,255,255,${Cv})`),ke.addColorStop(1,"rgba(255,255,255,0)"),s.globalCompositeOperation="lighter",s.shadowBlur=0,s.fillStyle=ke,s.fillRect(ie,G.y+6,Vo,G.h-12),s.globalCompositeOperation="source-over"}else C.current=null;s.restore()}else s.save(),s.font='700 30px "Geist Mono", monospace',s.textAlign="center",s.textBaseline="middle",s.shadowColor=Ae,s.shadowBlur=10+10*Ft,s.fillStyle=Ae,s.fillText("A U T O M A T",G.x+G.w/2,G.y+G.h/2+1),s.restore();s.save(),s.globalAlpha=.55+.35*Ft,s.fillStyle=Ae,s.fillRect(G.x+24,G.y+G.h-8,G.w-48,2),s.restore(),Ie(s,P.x,P.y,P.w,P.h,12),s.fillStyle=Y.glassBg,s.fill(),s.lineWidth=3.5,s.strokeStyle=Y.ink,s.stroke(),s.lineWidth=2,s.strokeStyle=Y.glassEdge,s.stroke(),s.save(),Ie(s,P.x,P.y,P.w,P.h,12),s.clip();const rr=s.createLinearGradient(0,P.y,0,P.y+90);rr.addColorStop(0,`rgba(0,240,255,${.06+.04*Ft})`),rr.addColorStop(1,"rgba(0,240,255,0)"),s.fillStyle=rr,s.fillRect(P.x,P.y,P.w,90);const Bt=f.current,Ln=E.current,Pn=new Set;for(let V=0;V<Math.min(Ce,kv);V++){const I=Ln==null?void 0:Ln[V];Pn.add(I!=null?I%Mr:V)}for(let V=0;V<Mr;V++){const I=Math.floor(V/5),it=V%5,Ge=Ir[it],ie=Or[I]-kt/2-4;if(Bt.has(V))continue;const ke=Pn.has(V);Cr(s,Ge,ie,"standard",1,1,0,(K==="ready"||K==="vending")&&ke?1:.4,0,gt(de.get(Ne)))}for(const V of Or){s.fillStyle=Y.shelf,s.fillRect(P.x+6,V-4,P.w-12,5),s.fillStyle="rgba(0,0,0,0.25)",s.fillRect(P.x+6,V+1,P.w-12,3),s.save(),s.globalAlpha=.5,s.fillStyle=Y.ink,s.fillRect(P.x+6,V-5,P.w-12,1),s.restore();for(const I of Ir){const it=j.current.find(Ut=>Ir[Ut.slot%5]===I&&Or[Math.floor(Ut.slot/5)]===V&&M-Ut.startedAt<gn),ie=(it?Ws(Ko((M-it.startedAt)/gn)):0)*Math.PI*4,ke=V-kt/2-4;s.save();const Wt=(Ut,on,fn,mn,lt,se)=>{const vt=-Math.PI*.35+ie+se;s.beginPath(),s.ellipse(I+fn,ke+mn,Ut,on,0,vt,vt+Math.PI*1.4),s.strokeStyle=Y.ink,s.globalAlpha=.5*lt,s.lineWidth=4,s.stroke(),s.globalAlpha=lt,s.strokeStyle=Y.coil,s.lineWidth=2.5,s.stroke()};Wt(22,20,1.5,-3,.55,.5),Wt(26,24,0,2,1,0);const pe=-Math.PI*.35+ie+Math.PI*1.4,st=I+Math.cos(pe)*26,an=ke+2+Math.sin(pe)*24;s.globalAlpha=1,s.beginPath(),s.arc(st,an,3,0,Math.PI*2),s.fillStyle="#e8ecf1",s.fill(),s.lineWidth=1.5,s.strokeStyle=Y.ink,s.stroke(),s.restore()}}const nn=zt?P.x+P.w*.3:P.x+M/90%(P.w*1.6)-P.w*.3,Ue=s.createLinearGradient(nn,P.y,nn+90,P.y+P.h);Ue.addColorStop(0,"rgba(255,255,255,0)"),Ue.addColorStop(.5,"rgba(255,255,255,0.05)"),Ue.addColorStop(1,"rgba(255,255,255,0)"),s.fillStyle=Ue,s.fillRect(P.x,P.y,P.w,P.h);const rn=s.createLinearGradient(0,P.y+P.h-46,0,P.y+P.h);rn.addColorStop(0,"rgba(0,0,0,0)"),rn.addColorStop(1,"rgba(0,0,0,0.28)"),s.fillStyle=rn,s.fillRect(P.x,P.y+P.h-46,P.w,46),s.restore(),s.save(),s.strokeStyle="rgba(255,255,255,0.35)",s.lineWidth=1.5,s.beginPath(),s.moveTo(P.x+14,P.y+2),s.lineTo(P.x+P.w-14,P.y+2),s.stroke(),s.beginPath(),s.moveTo(P.x+2,P.y+12),s.lineTo(P.x+2,P.y+72),s.stroke();const ot=s.createLinearGradient(P.x,P.y,P.x+64,P.y+96);ot.addColorStop(0,"rgba(255,255,255,0.14)"),ot.addColorStop(1,"rgba(255,255,255,0)"),s.fillStyle=ot,s.beginPath(),s.moveTo(P.x+4,P.y+4),s.lineTo(P.x+62,P.y+4),s.lineTo(P.x+4,P.y+92),s.closePath(),s.fill(),s.restore(),s.save(),Ie(s,S.x+24,548,S.w-48,62,10),s.fillStyle="#14171d",s.fill(),s.lineWidth=2.5,s.strokeStyle=Y.ink,s.stroke(),s.lineWidth=1,s.strokeStyle="rgba(255,255,255,0.14)",s.beginPath(),s.moveTo(S.x+32,550),s.lineTo(S.x+S.w-34,550),s.stroke();for(const[V,I]of[[S.x+32,556],[S.x+S.w-32,556],[S.x+32,602],[S.x+S.w-32,602]])s.beginPath(),s.arc(V,I,2,0,Math.PI*2),s.fillStyle="#0a0c10",s.fill(),s.lineWidth=.8,s.strokeStyle="rgba(255,255,255,0.22)",s.stroke();s.fillStyle="#39404a",Ie(s,S.x+S.w-96,562,44,34,6),s.fill(),s.fillStyle="#0a0c10",s.fillRect(S.x+S.w-79,568,10,22),s.font='600 12px "Geist Mono", monospace',s.textAlign="left",s.textBaseline="middle",s.fillStyle="rgba(240,181,66,0.92)",s.fillText(`MULTIPLIER PACKS · 1-IN-${mr[Ne]} VENDS GOLD`,S.x+40,579),s.restore(),s.save(),Ie(s,H.x,H.y,H.w,H.h,10);const On=s.createLinearGradient(0,H.y,0,H.y+H.h);On.addColorStop(0,"#3a3f47"),On.addColorStop(.35,"#efe9dc"),On.addColorStop(1,"#cfc8b8"),s.fillStyle=On,s.fill(),s.clip(),s.fillStyle="rgba(0,0,0,0.35)",s.fillRect(H.x,H.y,H.w,10);const B=s.createLinearGradient(H.x,0,H.x+26,0);B.addColorStop(0,"rgba(0,0,0,0.22)"),B.addColorStop(1,"rgba(0,0,0,0)"),s.fillStyle=B,s.fillRect(H.x,H.y,26,H.h);const ne=s.createLinearGradient(H.x+H.w-26,0,H.x+H.w,0);ne.addColorStop(0,"rgba(0,0,0,0)"),ne.addColorStop(1,"rgba(0,0,0,0.22)"),s.fillStyle=ne,s.fillRect(H.x+H.w-26,H.y,26,H.h),s.restore();for(const V of j.current){const I=M-V.startedAt,it=V.slot%5,Ge=Math.floor(V.slot/5),ie=Ir[it],ke=Or[Ge]-kt/2-4,Wt=H.x+H.w/2,pe=Ph[V.slot%Ph.length],st=Wt+pe.dx,an=H.y+H.h/2+pe.dy,Ut=pe.rot*Math.PI/180,on=V.cls==="gold"?.85:0,fn=gt(V.cls==="gold"?Te:de.get(Ne)),mn=()=>{s.save(),Ie(s,P.x+2,P.y+2,P.w-4,P.h-4,10),s.clip()},lt=()=>{s.save(),Ie(s,H.x+2,H.y+2,H.w-4,H.h-4,8),s.clip()};if(X){const se=Ko(I/Rv);lt(),Cr(s,st,an,V.cls,1,1,Ut,se,on*se,fn),s.restore();continue}if(I<gn){const se=Ws(I/gn);mn(),Cr(s,ie,ke+se*6,V.cls,1+se*.03,1+se*.03,se*.06,1,on,fn),s.restore()}else if(I<gn+Ha){const se=Ko((I-gn)/Ha),vt=se*se,Vt=P.y+P.h+kt,Nt=ke+6+(Vt-ke-6)*vt;mn(),Cr(s,ie,Nt,V.cls,1,1,.05+se*.16,1,on,fn),s.restore()}else if(!(I<gn+Ha+ql))if(I<Fs){const se=Ko((I-gn-Ha-ql)/Yf),vt=se*se,Vt=H.y-kt/2+6,Nt=Vt+(an-Vt)*vt;p.current<.05&&(p.current=1),lt(),Cr(s,st,Nt,V.cls,1,1,Ut*Ws(se),1,on,fn),s.restore()}else{const se=I-Fs;let vt=1,Vt=1;if(se<Ta){const Nt=se/Ta;vt=1+.12*(1-Math.abs(Nt*2-1)),Vt=1-.16*(1-Math.abs(Nt*2-1))}else if(se<Ta+js){const Nt=Pv((se-Ta)/js);vt=1.04-.04*Nt,Vt=.94+.06*Nt}lt(),Cr(s,st,an,V.cls,vt,Vt,Ut,1,on,fn),s.restore()}}const q=j.current.some(V=>{if(V.cls!=="gold")return!1;const I=M-V.startedAt-Fs;return I>=0&&I<=Ta+js}),ae=p.current;ae>.01&&(p.current=X?0:ae*.86),s.save(),Ie(s,H.x-2,H.y-4,H.w+4,H.h+8,10),s.clip(),s.translate(H.x+H.w/2,H.y+2),s.rotate(-ae*.28),s.fillStyle=Y.flapTop,s.fillRect(-220/2+4,0,H.w-8,6),s.fillStyle=Y.flapBottom,s.fillRect(-220/2+4,6,H.w-8,4),s.strokeStyle=Y.ink,s.lineWidth=1.5,s.strokeRect(-220/2+4,0,H.w-8,10),s.strokeStyle="rgba(255,255,255,0.5)",s.lineWidth=1,s.beginPath(),s.moveTo(-220/2+6,1),s.lineTo(H.w/2-6,1),s.stroke(),s.restore(),Ie(s,H.x,H.y,H.w,H.h,10),s.lineWidth=4.5,s.strokeStyle=Y.ink,s.stroke(),s.lineWidth=3,s.strokeStyle=q?Y.goldBody:Y.trayLip,s.stroke(),s.save();const me=128,He=H.x+H.w/2-me/2,Ve=H.y+H.h+7;Ie(s,He,Ve,me,17,4),s.fillStyle="#14171d",s.fill(),s.strokeStyle=Y.ink,s.lineWidth=1.5,s.stroke(),s.beginPath(),s.arc(He+6,Ve+8.5,1.5,0,Math.PI*2),s.arc(He+me-6,Ve+8.5,1.5,0,Math.PI*2),s.fillStyle="#0a0c10",s.fill(),s.lineWidth=.8,s.strokeStyle="rgba(255,255,255,0.22)",s.stroke(),s.font='600 11px "Geist Mono", monospace',s.fillStyle="#98a1b3",s.textAlign="center",s.textBaseline="middle",s.fillText("TAKE YOUR PACKS",H.x+H.w/2,Ve+9),s.restore()};return _=requestAnimationFrame(U),()=>cancelAnimationFrame(_)},[]);const m=d?c.jsxs("div",{"aria-hidden":!1,style:{position:"absolute",inset:0,pointerEvents:"none",zIndex:4},children:[c.jsx("style",{children:`
        @keyframes vendSlotBloom {
          0%   { opacity: 0.95; transform: scale(1.55); }
          100% { opacity: 0;    transform: scale(1); }
        }
        .vend-slot-bloom { animation: vendSlotBloom ${Ev}ms ease-out both; }
        @keyframes vendSlotBreathe {
          0%   { opacity: 0.55; }
          50%  { opacity: 1; }
          100% { opacity: 0.55; }
        }
        .vend-slot-glow { animation: vendSlotBreathe ${Lh}ms ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) {
          .vend-slot-bloom { animation: none; opacity: 0; }
          .vend-slot-glow { animation: none; opacity: 0.85; }
        }
        .vend-slot-cell:hover:not(:disabled) .vend-slot-tag,
        .vend-slot-cell:focus-visible .vend-slot-tag { color: #e8ecf1; }
      `}),Array.from({length:Mr},(y,s)=>{const T=Math.floor(s/5),A=s%5,$=Ir[A],O=Or[T]-kt/2-4,W=u&&!!(l!=null&&l.includes(s)),be=(l==null?void 0:l.indexOf(s))??-1;return c.jsxs("button",{type:"button",className:"vend-slot-cell","aria-label":`Select slot ${Ql(s)}`,"aria-pressed":W,disabled:!u,onClick:()=>d(s),style:{position:"absolute",left:`${($-Nh/2)/Hn*100}%`,top:`${(O-Ah/2)/Pr*100}%`,width:`${Nh/Hn*100}%`,height:`${Ah/Pr*100}%`,padding:0,margin:0,border:`1px solid ${W?g:"rgba(255,255,255,0.10)"}`,borderRadius:9,background:W?`${g}1f`:"transparent",cursor:u?"pointer":"default",pointerEvents:u?"auto":"none",touchAction:"manipulation",transition:"border-color 110ms ease, background 110ms ease"},children:[W&&c.jsx("span",{"aria-hidden":!0,className:"vend-slot-glow",style:{position:"absolute",inset:0,borderRadius:9,boxShadow:`0 0 14px 1px ${g}, inset 0 0 10px ${g}55`,pointerEvents:"none",animationDelay:`-${Date.now()%Lh}ms`}}),W&&c.jsx("span",{"aria-hidden":!0,className:"vend-slot-bloom",style:{position:"absolute",inset:-2,borderRadius:11,border:`2px solid ${g}`,boxShadow:`0 0 18px 4px ${g}`,pointerEvents:"none"}},`bloom-${be}`),c.jsx("span",{className:"vend-slot-tag",style:{position:"absolute",top:3,left:4,fontFamily:'"Geist Mono", ui-monospace, monospace',fontSize:10,fontWeight:700,letterSpacing:"0.04em",color:W?g:"#9aa3b2",background:"rgba(6,8,12,0.62)",borderRadius:4,padding:"1px 4px",lineHeight:1.2,pointerEvents:"none"},children:Ql(s)})]},s)})]}):null;return c.jsxs("div",{style:{position:"relative",width:"100%",maxWidth:Yl,margin:"0 auto"},children:[c.jsx("canvas",{ref:w,role:"img","aria-label":"AUTOMAT vending machine dispensing multiplier packs",style:{width:"100%",maxWidth:Yl,height:"auto",display:"block"}}),m]})}let De=null;const Iv=2600,Mv=45,Dv=190,$v=70,Hv=130,Ih=.16,Qf=340,qf=210,Zf=.05,Jf=150,e0=55,t0=120,n0=.14,Zl=.2,Us=[1318.5,1661.2,1975.5],jv=.07,zv=340,Fv=.075,Bv=1900,Wv=50,Mh=660,Uv=260,Dh=.09,Vv=1480,Gv=9,Kv=26,Xv=.05,Yv=3050,Qv=.75,qv=230,Zv=.1,Jv=1250,ex=.9,tx=170,nx=.065,rx=.07,ax=124,ox=48,ix=155,sx=.105,lx=320,dx=2,cx=34,hx=.05,Vs=[880,1174.7],ux=.055,px=185,fx=.05,mx=880,gx=3,vx=70,xx=.07,wx=300,yx=215,bx=190,kx=.055,Ex=.05;function Sx(){if(!De)try{const e=window.AudioContext||window.webkitAudioContext;De=new e}catch{De=null}De&&De.state==="suspended"&&De.resume(),Cx()}function Tx(e,t){const n=Math.max(1,Math.floor(e.sampleRate*t)),r=e.createBuffer(1,n,e.sampleRate),a=r.getChannelData(0);for(let o=0;o<n;o++)a[o]=Math.random()*2-1;return r}function Nn(e,t,n,r,a=0){if(!De)return;const o=De.currentTime+a,i=r/1e3,l=De.createBufferSource();l.buffer=Tx(De,i+.01);const d=De.createBiquadFilter();d.type="bandpass",d.frequency.value=e,d.Q.value=t;const u=De.createGain();u.gain.setValueAtTime(n,o),u.gain.exponentialRampToValueAtTime(1e-4,o+i),l.connect(d),d.connect(u),u.connect(De.destination),l.start(o),l.stop(o+i+.01)}function Jn(e,t,n,r,a=0,o="sine"){if(!De)return;const i=De.currentTime+a,l=r/1e3,d=De.createOscillator();d.type=o,d.frequency.setValueAtTime(e,i),t!==e&&d.frequency.exponentialRampToValueAtTime(Math.max(20,t),i+l);const u=De.createGain();u.gain.setValueAtTime(n,i),u.gain.exponentialRampToValueAtTime(1e-4,i+l),d.connect(u),u.connect(De.destination),d.start(i),d.stop(i+l+.01)}function Cx(){Nn(Iv,6,Ih,Mv),Jn(Dv,$v,Ih,Hv,.05)}function Gs(){Nn(Qf,1.4,Zf,qf),Jn(Jf,e0,n0,t0,Zl)}function ui(){Nn(Qf,1.4,Zf,qf),Jn(Jf,e0,n0,t0,Zl);for(let e=0;e<Us.length;e++)Jn(Us[e],Us[e],Fv,zv,Zl+.1+e*jv,"triangle")}function Rx(){Nn(Bv,5,Dh,Wv),Jn(Mh,Mh,Dh,Uv,.06,"triangle")}function _x(){Nn(Vv,Gv,Xv,Kv)}function Nx(){Nn(Yv,Qv,Zv,qv),Nn(Jv,ex,nx,tx,rx)}function Ax(){Nn(lx,dx,hx,cx),Jn(ax,ox,sx,ix,.02)}function Lx(){for(let e=0;e<Vs.length;e++)Jn(Vs[e],Vs[e],fx,px,e*ux,"triangle")}function Px(){Nn(mx,gx,xx,vx),Jn(wx,yx,kx,bx,Ex)}const ja={easy:"EASY · TIDE",medium:"MEDIUM · STORM",hard:"HARD · OBSIDIAN"},Ox=1000000000n,Ix=1000000n,$h=100000n,Mx=20,r0=820,Dx=1e3,Hh=700;function jh(){return{phase:{kind:"ready"},balanceLamports:Ox,selectedTier:Fi,committedTier:Fi,wagerPerPackLamports:Ix,packCount:3,committedSeedHashHex:null,dispensed:[],trayLamports:0n,revealPace:"staggered",history:[]}}function Xo(e){let t="";for(let n=0;n<e.length;n++)t+=e[n].toString(16).padStart(2,"0");return t}async function a0(e){const t=e.reduce((a,o)=>a+o.length,0),n=new Uint8Array(t);let r=0;for(const a of e)n.set(a,r),r+=a.length;return new Uint8Array(await crypto.subtle.digest("SHA-256",n))}function Jl(e){const t=new Uint8Array(8);let n=e;for(let r=0;r<8;r++)t[r]=Number(n&0xffn),n>>=8n;return t}const zh=1n<<64n,$x=zh-zh%Et;async function o0(e,t,n=Fi){const r=new TextEncoder().encode(`VENDPACK:${n}`);for(let a=0n;;a++){const o=await a0([e,r,Jl(BigInt(t)),Jl(a)]);let i=0n;for(let l=0;l<8;l++)i|=BigInt(o[l])<<BigInt(8*l);if(i<$x)return i%Et}}async function Hx(e,t,n,r){const a=crypto.getRandomValues(new Uint8Array(32)),o=await a0([a]),i=[];for(let l=0;l<t;l++){const d=await o0(a,l,r),u=$a(d,r);i.push({packIndex:l,roll:d,prizeId:u.id,cls:u.cls,multiplierBps:u.multiplierBps,payoutLamports:wo(n,u.multiplierBps)})}return{serverSeed:a,serverSeedHash:o,roundId:e,packs:i}}function jx(e,t){return e.phase.kind==="vending"||e.selectedTier===t?e:{...e,selectedTier:t}}function zx(e,t){if(e.phase.kind==="vending")return e;let n=t;return n<$h&&(n=$h),n>e.balanceLamports&&(n=e.balanceLamports),n===e.wagerPerPackLamports?e:{...e,wagerPerPackLamports:n}}function Fx(e,t){if(e.phase.kind==="vending"||!Number.isInteger(t))return e;const n=Math.min(wn,Math.max(zi,t));return n===e.packCount?e:{...e,packCount:n}}function Bx(){const[e,t]=k.useState(jh),n=k.useRef(null),r=k.useRef(1n),a=k.useRef(e);k.useEffect(()=>{a.current=e},[e]);const o=k.useCallback(h=>{t(p=>jx(p,h))},[]),i=k.useCallback(h=>{t(p=>zx(p,h))},[]),l=k.useCallback(h=>{t(p=>Fx(p,h))},[]),d=k.useCallback(()=>{t(h=>h.phase.kind!=="vending"?{...h,revealPace:h.revealPace==="staggered"?"instant":"staggered"}:h)},[]),u=k.useCallback(()=>{const h=n.current;if(!h)return;const p=a.current;if(p.phase.kind!=="vending")return;const f=p.wagerPerPackLamports*BigInt(h.packs.length);let m=0n,y=0;for(const T of h.packs)m+=T.payoutLamports,T.cls==="gold"&&y++;const s={won:m>0n,tier:p.committedTier,tierLabel:ja[p.committedTier],wagerPerPackLamports:p.wagerPerPackLamports,packCount:h.packs.length,totalWagerLamports:f,totalPayoutLamports:m,aggregateBps:wv(f,m),goldCount:y,packs:h.packs.map(T=>({...T})),serverSeedHex:Xo(h.serverSeed),serverSeedHashHex:Xo(h.serverSeedHash),roundIdHex:Xo(Jl(h.roundId))};Rx(),t(T=>({...T,phase:{kind:"settled",outcome:s},balanceLamports:T.balanceLamports+m,history:[{packCount:s.packCount,totalWagerLamports:f,totalPayoutLamports:m,aggregateBps:s.aggregateBps,goldCount:y,won:s.won},...T.history].slice(0,Mx)}))},[]),g=k.useCallback(async()=>{const h=a.current;if(h.phase.kind!=="ready"||h.packCount<zi||h.packCount>wn)return;const p=h.wagerPerPackLamports*BigInt(h.packCount);if(p<=0n||p>h.balanceLamports)return;Sx();const f=r.current;r.current=f+1n;const m=h.selectedTier,y=await Hx(f,h.packCount,h.wagerPerPackLamports,m);n.current=y,t(s=>({...s,phase:{kind:"vending"},balanceLamports:s.balanceLamports-p,committedTier:m,committedSeedHashHex:Xo(y.serverSeedHash),dispensed:[],trayLamports:0n}))},[]),x=k.useCallback(()=>{const h=n.current,p=a.current;if(!h||p.phase.kind!=="vending"||p.dispensed.length>=h.packs.length)return;let f=0n;for(const y of h.packs)f+=y.payoutLamports;h.packs.slice(p.dispensed.length).some(y=>y.cls==="gold")?ui():Gs(),t(y=>y.phase.kind==="vending"?{...y,dispensed:h.packs.map(s=>({...s})),trayLamports:f}:y),setTimeout(()=>u(),Hh)},[u]),w=k.useCallback(()=>{t(h=>h.phase.kind==="settled"?{...h,phase:{kind:"ready"},dispensed:[],trayLamports:0n}:h),n.current=null},[]),E=k.useCallback(()=>{n.current=null,t(jh())},[]);k.useEffect(()=>{if(e.phase.kind!=="vending")return;const h=n.current;if(!h)return;if(e.revealPace==="instant"){let f=0n;for(const y of h.packs)f+=y.payoutLamports;h.packs.some(y=>y.cls==="gold")?ui():Gs(),t(y=>y.phase.kind==="vending"?{...y,dispensed:h.packs.map(s=>({...s})),trayLamports:f}:y);const m=setTimeout(()=>u(),Hh);return()=>clearTimeout(m)}const p=setInterval(()=>{const f=a.current;if(f.phase.kind!=="vending"){clearInterval(p);return}const m=f.dispensed.length;if(m>=h.packs.length){clearInterval(p);return}const y=h.packs[m];y.cls==="gold"?ui():Gs(),t(s=>s.phase.kind==="vending"?{...s,dispensed:[...s.dispensed,{...y}],trayLamports:s.trayLamports+y.payoutLamports}:s),m+1>=h.packs.length&&(clearInterval(p),setTimeout(()=>u(),Dx))},r0);return()=>clearInterval(p)},[e.phase.kind,u]);const R=e.wagerPerPackLamports*BigInt(e.packCount),C=BigInt(e.packCount)*wo(e.wagerPerPackLamports,Zt[e.selectedTier]),j=e.phase.kind==="ready"&&e.packCount>=zi&&e.packCount<=wn&&R>0n&&R<=e.balanceLamports;return k.useMemo(()=>({state:e,canVend:j,totalCostLamports:R,maxWinLamports:C,setTier:o,setWager:i,setPackCount:l,toggleRevealPace:d,vendPacks:g,skipReveal:x,acknowledgeSettlement:w,closeSession:E}),[e,j,R,C,o,i,l,d,g,x,w,E])}const b={room:"#07090d",ink:"rgba(13, 15, 21, 0.95)",cardEdge:"rgba(122, 134, 152, 0.22)",text:"#e8ecf1",dim:"#9aa3b2",dimLift:"#b7c1d0",faint:"#5c6675",cyan:"#00F0FF",cyanDim:"rgba(0, 240, 255, 0.14)",gold:"#f0b542",goldDim:"rgba(240, 181, 66, 0.14)",mono:'"Geist Mono", ui-monospace, monospace',sans:'"Geist", system-ui, sans-serif',cream:"#EAE3D0",creamHi:"#F6F1E2",creamLo:"#CFC5A9",creamDeep:"#B9AE92",inkLine:"#17191c",inkText:"#1a1d21",inkSoft:"#4a4f57",well:"#0E1116",amber:"#FFB63A",amberGlow:"rgba(255, 182, 58, 0.40)"},yo=[100000n,250000n,500000n,1000000n,2000000n,5000000n,10000000n],Fh=yo[0],Bh=yo[yo.length-1],Wh=10000n;function Wx(e){const t=e.trim().replace(",",".");if(t===""||!/^\d*\.?\d*$/.test(t)||!/\d/.test(t))return null;const[n,r=""]=t.split("."),a=`${n||"0"}${(r+"000000").slice(0,6)}`;let o;try{o=BigInt(a)}catch{return null}return o=o/Wh*Wh,o<Fh&&(o=Fh),o>Bh&&(o=Bh),o}const Uh={flex:1,minHeight:44,fontFamily:'"Geist Mono", ui-monospace, monospace',fontWeight:700,fontSize:15,letterSpacing:"0.06em",textAlign:"center",color:b.amber,textShadow:`0 0 7px ${b.amberGlow}`,border:"1.5px solid var(--sk-line)",borderRadius:8,boxShadow:"inset 0 2px 5px rgba(0,0,0,0.75), inset 0 -1px 0 rgba(255,255,255,0.05), 0 0 0 1px var(--sk-deep)",padding:"0 10px",cursor:"pointer",touchAction:"manipulation",colorScheme:"dark"},Ux={background:b.well,color:b.amber,fontFamily:b.mono,fontWeight:600},Vx="cover",Gx="center bottom",Kx=1.05,Xx=1,Yx=.42,Qx=.26,Yo=2,za=4,Qo=za/100,Bi={wide:{src:"/room-templates/t12-ink-canteen-wide.png",aspect:2752/1536,alcove:{left:.3216,right:.6021,top:.2546,floor:.724},fill:.94},portrait:{src:"/room-templates/t12-ink-canteen-portrait.png",aspect:1536/2752,alcove:{left:.2441,right:.7969,top:.2769,floor:.6973},fill:.95}},Re={left:42/520,top:18/760,width:436/520,height:700/760},i0=500,qa=1700,s0=1200,Vh=qa+s0,Gh=400,qx=340,Ca=40,Zx=.62,Za=[{t:0,v:0},{t:i0,v:0},{t:800,v:.4},{t:1100,v:.15},{t:1400,v:.55},{t:1550,v:.85},{t:qa,v:1}],ed=.45,Kh=300;(()=>{let e=0,t=-1/0;for(let n=1;n<Za.length;n++){const r=Za[n-1],a=Za[n],o=a.v-r.v;if(Math.abs(o)>ed+1e-9)throw new Error(`OPEN_TL_CURVE: segment ${r.t}->${a.t}ms moves ${o.toFixed(2)}, over the ${ed} flicker ceiling`);const i=Math.sign(o);if(i!==0&&e!==0&&i!==e){if(r.t-t<Kh)throw new Error(`OPEN_TL_CURVE: brightness reversals at ${t}ms and ${r.t}ms are under ${Kh}ms apart`);t=r.t}i!==0&&(e=i)}})();const Jx=50,e1=1200,t1=["/skin/mural.png","/skin/mural-storm.png","/skin/mural-obsidian.png","/skin/pack-standard-cut.png","/skin/pack-storm-cut.png","/skin/pack-obsidian-cut.png","/skin/pack-gold-cut.png","/skin/swoobz-logo.svg"];function n1(e){if(typeof Image>"u")return Promise.resolve();const t=new Image;return t.src=e,typeof t.decode=="function"?t.decode().catch(()=>{}):Promise.resolve()}const r1=typeof window>"u"?Promise.resolve():Promise.all([Bi.wide.src,Bi.portrait.src,...t1].map(n1)),a1=2e3,o1=400,i1=300,Ks=1450,s1=[.2,.7,.2,1],l1="rgba(255, 190, 110, 0.35)",Xh=8200,Ra=140,Xs=260,Yh=.13,d1=.8;function c1(e,t,n,r,a){const o=e.alcove,i=(o.left+o.right)/2;let d=t.h/e.fill/(o.floor-o.top),u=d*e.aspect;const g=r??t.x+t.w/2;if(n){const E=g,R=t.y+t.h,C=n.x+n.w,j=n.y+n.h,h=Math.max((E-n.x)/(i-Qo),(C-E)/(1-Qo-i)),p=Math.max((R-n.y)/(o.floor-Qo),(j-R)/(1-Qo-o.floor)),f=Math.max(1,h/u,p/d),m=Math.max(1,2*(g-t.x)),y=a===void 0?1/0:Math.max(1,m/(a*(o.right-o.left)*u)),s=Math.min(f,y);u*=s,d*=s}const x=g-u*i,w=t.y+t.h-d*o.floor;return{bg:{x,y:w,w:u,h:d},niche:{x:x+u*o.left,y:w+d*o.top,w:u*(o.right-o.left),h:d*(o.floor-o.top)},body:t}}function l0(e){return`rgba(4, 6, 9, ${e})`}function d0(e){return`rgba(4, 6, 9, ${Math.min(.94,e+Qx).toFixed(3)})`}function h1(e){const t=d=>(d*100).toFixed(2),n=(e.niche.x+e.niche.w/2-e.bg.x)/e.bg.w,r=(e.niche.y+e.niche.h/2-e.bg.y)/e.bg.h,a=e.niche.w*Kx/e.bg.w,o=e.niche.h*Xx/e.bg.h,i="var(--room-scrim-near)";return`radial-gradient(${t(a)}% ${t(o)}% at ${t(n)}% ${t(r)}%, ${i} 0%, ${i} ${t(Yx)}%, var(--room-scrim-far) 100%)`}function Qh(e,t){const n=e[0],r=e[e.length-1];if(t<=n.t)return n.v;if(t>=r.t)return r.v;for(let a=1;a<e.length;a++){const o=e[a];if(t<=o.t){const i=e[a-1],l=(t-i.t)/(o.t-i.t);return i.v+(o.v-i.v)*l}}return r.v}function u1(e,t,n){const r=t-e;return r>n?e+n:r<-n?e-n:t}function p1(e,t){const[n,r,a,o]=[e[0],e[1],e[2],e[3]];if(t<=0)return 0;if(t>=1)return 1;const i=g=>3*(1-g)*(1-g)*g*n+3*(1-g)*g*g*a+g*g*g;let l=0,d=1,u=t;for(let g=0;g<24;g++)i(u)<t?l=u:d=u,u=(l+d)/2;return 3*(1-u)*(1-u)*u*r+3*(1-u)*u*u*o+u*u*u}function Ys(e,t){const n=t.getBoundingClientRect(),r=e.getBoundingClientRect();let a=r.left,o=r.top,i=r.width,l=r.height;for(let d=e;d&&d!==t;d=d.parentElement){const u=getComputedStyle(d).transform;if(!u||u==="none")continue;const g=new DOMMatrixReadOnly(u);if(!g.a||!g.d)continue;const x=d.getBoundingClientRect();a=x.left-g.e+(a-x.left)/g.a,o=x.top-g.f+(o-x.top)/g.d,i/=g.a,l/=g.d}return{x:a-n.left,y:o-n.top,w:i,h:l}}function qh(e){const t=e.getBoundingClientRect(),n=getComputedStyle(e),r=parseFloat(n.paddingLeft)||0,a=parseFloat(n.paddingTop)||0,o=parseFloat(n.paddingRight)||0,i=parseFloat(n.paddingBottom)||0;return{x:t.left+r,y:t.top+a,w:e.clientWidth-r-o,h:e.clientHeight-a-i}}function f1(e,t,n){const r=Math.min(t.w/e.bg.w,t.h/e.bg.h),a=e.bg.x+e.bg.w/2,o=e.bg.y+e.bg.h/2,i=t.w/2-r*a,l=t.h/2-r*o;return{s:r+(1-r)*n,tx:i*(1-n),ty:l*(1-n)}}function Zh(e,t,n,r=0){const a=(e.s-1)*t+e.tx+e.s*r,o=(e.s-1)*n+e.ty;return`translate(${a.toFixed(2)}px, ${o.toFixed(2)}px) scale(${e.s.toFixed(4)})`}const $r=ac,m1=360/$r.length,Lt={easy:{scrim:.6,glow:"rgba(61, 220, 151, 0.16)",led:"#3ddc97",spillTop:"rgba(61, 220, 151, 0.05)",spillBottom:"rgba(61, 220, 151, 0.08)"},medium:{scrim:.53,glow:"rgba(180, 200, 235, 0.14)",led:"#9fb6e8",spillTop:"rgba(159, 182, 232, 0.05)",spillBottom:"rgba(159, 182, 232, 0.07)"},hard:{scrim:.47,glow:"rgba(242, 166, 60, 0.16)",led:"#F2A63C",spillTop:"rgba(242, 166, 60, 0.05)",spillBottom:"rgba(242, 166, 60, 0.09)"}},ee={easy:{face:b.cream,hi:b.creamHi,lo:b.creamLo,deep:b.creamDeep,line:b.inkLine,ink:b.inkText,inkSoft:b.inkSoft,frame:"rgba(23, 25, 28, 0.16)",accent:b.cyan,accentDim:b.cyanDim,shade:"rgba(120, 108, 84, 0.42)",screwHi:"#FFFCF2",screwLo:b.creamDeep,wellRim:"rgba(255,255,255,0.06)",capEdge:"#9B8F76",capContact:"rgba(86, 76, 55, 0.40)"},medium:{face:"#AEB9C7",hi:"#D9E1EA",lo:"#8D99A8",deep:"#76828F",line:"#14181e",ink:"#14181f",inkSoft:"#23292f",frame:"rgba(20, 24, 30, 0.20)",accent:"#9FB6E8",accentDim:"rgba(159, 182, 232, 0.20)",shade:"rgba(58, 74, 96, 0.42)",screwHi:"#EDF2F8",screwLo:"#6E7A88",wellRim:"rgba(217,225,234,0.10)",capEdge:"#5C6774",capContact:"rgba(32, 44, 60, 0.44)"},hard:{face:"#262A31",hi:"#3E434D",lo:"#1A1D23",deep:"#0F1216",line:"#0a0c0f",ink:b.cream,inkSoft:"#B9C0CC",frame:"rgba(234, 227, 208, 0.14)",accent:"#F2A63C",accentDim:"rgba(242, 166, 60, 0.22)",shade:"rgba(0, 0, 0, 0.55)",screwHi:"#79818F",screwLo:"#14171b",wellRim:"rgba(185,192,204,0.34)",capEdge:"#080A0D",capContact:"rgba(0, 0, 0, 0.66)"}},td="rgba(255,255,255,0.85)",g1="rgba(255,255,255,0.34)",c0="rgba(255,255,255,0.12)",h0="rgba(255,255,255,0.95)",It=4,Jh=1,eu=2,nd=[`linear-gradient(180deg, ${g1} 0, ${c0} 1px, rgba(255,255,255,0) 3px)`,"linear-gradient(180deg, var(--tier-key-top, var(--sk-hi)) 0%, var(--sk-face) 54%, var(--tier-key-bottom, var(--sk-lo)) 100%)"].join(", "),u0=[`inset 0 1.5px 0 ${h0}`,"inset 0 0 0 1px rgba(255,255,255,0.20)","inset 0 -4px 5px var(--sk-shade)",`0 ${It}px 0 var(--sk-cap-edge)`,`0 ${It+1}px 0 var(--sk-line)`,`0 ${It+2}px 7px var(--sk-cap-contact)`],rd=u0.join(", "),v1=["inset 0 2px 5px var(--sk-shade)","inset 0 0 0 1px rgba(255,255,255,0.10)","inset 0 -1px 0 rgba(255,255,255,0.30)",`0 ${Jh}px 0 var(--sk-cap-edge)`,`0 ${Jh+1}px 3px var(--sk-cap-contact)`].join(", "),Mt={easy:Qs(ee.easy),medium:Qs(ee.medium),hard:Qs(ee.hard)};function Qs(e){return{plaqueTop:e.hi,plaqueBottom:e.lo,keyTop:e.hi,keyBottom:e.lo,frame:e.frame,label:e.ink}}const p0=.46,f0=.4,x1=4,w1=5,y1=6,ad="4, 6, 9";function m0({dim:e}){return c.jsx("div",{"aria-hidden":!0,className:"vend-reveal-scrim",style:{position:"absolute",top:"-100vmax",left:"-100vmax",right:"-100vmax",bottom:"-100vmax",zIndex:x1,pointerEvents:"none",background:`rgba(${ad}, ${e})`}})}const g0=27,b1=g0-2*2-2*1,k1="#FFB63A",E1="rgba(255, 182, 58, 0.55)",v0="#0E1116",x0=[`0 0 0 1px ${v0}`,"inset 0 1px 1.5px rgba(0,0,0,0.75)","0 0 0 2px var(--sk-cap-edge)","0 1px 0 1px rgba(255,255,255,0.34)"],S1=[`0 0 7px ${E1}`,"inset 0 1px 1px rgba(255, 236, 200, 0.55)",...x0].join(", "),T1=["inset 0 1px 2px rgba(0, 0, 0, 0.85)",...x0].join(", "),C1=700,R1="cubic-bezier(0.35, 0.9, 0.3, 1)",tu=[["--sk-face",ee.easy.face],["--sk-hi",ee.easy.hi],["--sk-lo",ee.easy.lo],["--sk-deep",ee.easy.deep],["--sk-line",ee.easy.line],["--sk-ink",ee.easy.ink],["--sk-ink-soft",ee.easy.inkSoft],["--sk-accent",ee.easy.accent],["--sk-accent-dim",ee.easy.accentDim],["--sk-shade",ee.easy.shade],["--sk-screw-hi",ee.easy.screwHi],["--sk-screw-lo",ee.easy.screwLo],["--sk-well-rim",ee.easy.wellRim],["--sk-cap-edge",ee.easy.capEdge],["--sk-cap-contact",ee.easy.capContact],["--tier-led",Lt.easy.led],["--room-scrim-near",l0(Lt.easy.scrim)],["--room-scrim-far",d0(Lt.easy.scrim)],["--room-glow",Lt.easy.glow],["--tier-plaque-top",Mt.easy.plaqueTop],["--tier-plaque-bottom",Mt.easy.plaqueBottom],["--tier-key-top",Mt.easy.keyTop],["--tier-key-bottom",Mt.easy.keyBottom],["--tier-frame",Mt.easy.frame],["--tier-label",Mt.easy.label]],_1=.62,ge={w:_1*Re.width,h:Re.height*(760/520),top:Re.top*(760/520),bodyRight:Re.left+Re.width},nu=2,ru=2,N1="#0E1116",oa=.028,dr=ge.bodyRight+oa,A1=(1+(oa+ge.w)/Re.width)/2,L1=(oa+ge.w)/2,P1=190,O1=790,od=520,ia=520/760,w0=250,y0=148,yt=768,I1=(yt-w0)*ia,Ja=44,Fa=8,M1=12,id=2*(Ja+Fa+M1),Hr=dr+ge.w-Re.left,D1=8,_a=8,b0=62,$1=24,k0=Ja*2+6,H1=397,E0=Math.max((k0+$1)/ge.w,H1/ge.h),j1=Math.ceil(E0/ia+y0),au="(max-width: 940px) and (orientation: portrait)",z1=["(min-width: 941px)","(orientation: landscape)"];function Zr(e){return z1.map(t=>e?`${t} and ${e}`:t).join(", ")}const F1=Zr(),qs=Zr(`(max-height: ${yt-.02}px)`),ou=`(orientation: landscape) and (max-height: ${j1-.02}px)`,S0="linear-gradient(180deg, var(--sk-hi) 0%, var(--sk-face) 46%, var(--sk-lo) 100%)",B1=10,Na=18,Zs=26,iu=18,T0=8,su=8,W1=14,Js=8,Rr=32,U1=22,V1=8,G1=4,K1=3,X1=12*.6,el=6,qo=9,tl=8,Aa=4,Y1=3;function Q1(e,t){if(!e||!t)return 0;let n=0,r=e;for(;r&&r!==t;)n+=r.offsetTop,r=r.offsetParent;return r!==t?0:Math.max(0,Math.ceil(t.offsetHeight-n)+V1)}const or=(e,t)=>Math.ceil(e*X1+t*2+Y1),q1=4,lu=305,Z1=718/760,du=.11,J1=.13,ew=.08,C0=J1*Re.width*(520/760),tw=Z1-ew*C0;function R0(e,t){const n=t-e;return{left:e-du*n,w:n*(1+2*du)}}const cu=R0(Re.left,Re.left+Re.width),hu=R0(Re.left,dr+ge.w),_r=e=>`${(e*100).toFixed(4)}%`,nw=337,Mn=44,jr=6,uu=10,_0=780,N0=62,A0=56,L0=36+A0+10+6,pi=yn*Mn+(yn-1)*jr+24,fi=16,rw=48,pu=12,fu=13,aw=12,P0=id+fi+pi;function mu(e,t){if(t<yt)return!1;const n=Math.min(Math.min(_0,Math.max(od,t*N0/100)),(t-L0)*ia);return(e-P0)/Hr>=n}const gu=6,ow=28;function vu({wrap:e,className:t,children:n}){return e?c.jsx("div",{className:`vend-console-group${t?` ${t}`:""}`,children:n}):c.jsx(c.Fragment,{children:n})}const xu=-8,wu=14,iw=[],sw=880,yu=26,bu=6,lw=340;function ku(e,t){const n=[],r=new Set,a=Math.min(e.length,t);for(let i=0;i<a;i++)n.push(e[i]),r.add(e[i]);let o=0;for(let i=a;i<t;i++){for(;r.has(o);)o++;n.push(o),r.add(o),o++}return n}function dw(){const[e,t]=k.useState(!1);return k.useEffect(()=>{const n=window.matchMedia("(prefers-reduced-motion: reduce)");t(n.matches);const r=a=>t(a.matches);return n.addEventListener("change",r),()=>n.removeEventListener("change",r)},[]),e}function O0({children:e,style:t,className:n,dark:r=!1}){return r?c.jsxs("div",{className:`vend-card vend-card-dark${n?` ${n}`:""}`,style:{position:"relative",overflow:"hidden",background:"linear-gradient(180deg, #191d25 0%, #10141a 100%)",border:`2px solid ${b.ink}`,borderRadius:12,padding:"16px 16px 14px",boxShadow:"inset 0 1px 0 rgba(255,255,255,0.10), inset 0 -1px 0 rgba(0,0,0,0.4), 0 8px 18px rgba(0,0,0,0.4)",...t},children:[c.jsx("span",{"aria-hidden":!0,style:{position:"absolute",top:0,left:14,right:14,height:2,borderRadius:1,background:"var(--tier-led, rgba(0,240,255,0.5))",opacity:.45}}),e]}):c.jsxs("div",{className:`vend-card${n?` ${n}`:""}`,style:{position:"relative",overflow:"hidden",background:S0,border:"2px solid var(--sk-line)",borderRadius:12,padding:"16px 16px 14px",color:"var(--sk-ink)",boxShadow:[`inset 0 2px 0 ${td}`,"inset 0 -3px 4px var(--sk-shade)","inset 2px 0 3px rgba(255,255,255,0.35)","0 6px 16px rgba(0,0,0,0.45)"].join(", "),...t},children:[c.jsx("span",{"aria-hidden":!0,style:{position:"absolute",top:5,left:14,right:14,height:3,borderRadius:2,background:"var(--tier-led, #00F0FF)",boxShadow:"0 0 7px var(--tier-led, #00F0FF), inset 0 1px 1px rgba(0,0,0,0.35)",opacity:.8}}),c.jsx("span",{"aria-hidden":!0,style:{position:"absolute",inset:4,borderRadius:8,border:"1px solid var(--tier-frame, rgba(23,25,28,0.16))",pointerEvents:"none"}}),[{left:7},{right:7}].map((a,o)=>c.jsx("span",{"aria-hidden":!0,className:"vend-screw",style:{position:"absolute",top:7,...a}},o)),c.jsx("span",{"aria-hidden":!0,className:"vend-doodle"}),e]})}function cw({children:e}){return c.jsx("div",{className:"vend-label",style:{fontFamily:b.mono,fontSize:12,fontWeight:700,letterSpacing:"0.14em",color:"var(--tier-label, var(--sk-ink))",marginBottom:10,paddingBottom:6,borderBottom:"1px solid var(--sk-deep)"},children:e})}function La({children:e,size:t=15,coin:n=!1,className:r,style:a}){return c.jsxs("span",{className:`vend-ledwell${n?" has-coin":""}${r?` ${r}`:""}`,style:{fontSize:t,...a},children:[e,n&&c.jsx("span",{"aria-hidden":!0,className:"vend-coinslot"})]})}const bn={fontFamily:b.mono,fontWeight:700,border:"1.5px solid var(--sk-line)",borderRadius:9,background:nd,boxShadow:rd,color:"var(--sk-ink)",cursor:"pointer",minHeight:44,minWidth:44,touchAction:"manipulation"};function Nr({children:e,onClick:t,active:n=!1,disabled:r=!1,ariaLabel:a,grow:o=!1}){return c.jsx("button",{type:"button",onClick:t,disabled:r,"aria-label":a,"aria-pressed":n,className:"vend-hwkey",style:{...bn,fontSize:13,padding:"0 12px",flex:o?1:void 0,whiteSpace:"nowrap",boxShadow:n?["inset 0 0 0 2px var(--sk-accent)","inset 0 0 9px var(--sk-accent-dim)","0 0 12px var(--sk-accent-dim)",...u0].join(", "):bn.boxShadow,opacity:r?.62:1},children:e})}function sd({pack:e,delayMs:t=0,hidden:n=!1,width:r}){const a=!n&&e.cls==="gold",o=e.multiplierBps===0n;return c.jsxs("div",{className:"vend-chip",style:{animationDelay:`${t}ms`,fontFamily:b.mono,fontWeight:700,fontSize:13,lineHeight:"15px",padding:"3px 7px",...r?{width:r,minWidth:0,boxSizing:"border-box"}:{minWidth:b0},textAlign:"center",whiteSpace:"nowrap",borderRadius:9,border:`1px solid ${a?b.gold:n||o?b.cardEdge:"rgba(122,134,152,0.45)"}`,background:a?b.goldDim:"rgba(255,255,255,0.04)",color:a?b.gold:n||o?b.faint:b.text,boxShadow:a?`0 0 14px ${b.goldDim}`:"none"},children:[n?"?":o?"EMPTY":ve(e.payoutLamports),c.jsx("div",{className:"vend-chip-mult",style:{fontSize:11,lineHeight:"12px",fontWeight:600,color:a?b.gold:b.faint,opacity:n||o?0:1},children:n||o?" ":qt(e.multiplierBps)})]})}function Eu(e){return e.cls==="gold"?"gold":e.multiplierBps===0n?"empty":e.multiplierBps<10000n?"common":"rare"}const ir={empty:{label:"EMPTY",color:"#8b95a5",ray:"150,160,175",rayAlpha:0},common:{label:"COMMON",color:"#bfe6f2",ray:"120,200,230",rayAlpha:.22},rare:{label:"RARE",color:"#7fd7ff",ray:"80,200,255",rayAlpha:.4},gold:{label:"GOLD",color:"#f0b542",ray:"240,181,66",rayAlpha:.65}},hw=700,ld=620,uw=3,pw=170,mi=1050,Su=620,Tu=45,Ar=460,Cu=145,fw=260,Ru=.55,Wi=620,mw=380,dd=.62,_u=4,gw=8,Nu=6,vw=1.39,xw=10,nl=210,Au=300,Zo=72,ww=10,yw=84,Lu=14,bw=10,kw=3,Ew=12,Sw=30,Pu=4,Ou=4,Iu=1.4,Tw=320,Cw={easy:"/skin/pack-standard-cut.png",medium:"/skin/pack-storm-cut.png",hard:"/skin/pack-obsidian-cut.png"};function Rw({outcome:e,tier:t,onFinish:n}){const[r,a]=k.useState("enter"),[o,i]=k.useState(!1),l=k.useRef([]),d=k.useRef(null),[u,g]=k.useState({w:520,h:760}),[x,w]=k.useState(0),E=k.useRef(null),[R,C]=k.useState(yw),j=k.useRef(null),[h,p]=k.useState(Sw);k.useEffect(()=>{const B=[[E.current,q=>C(Math.ceil(q))],[j.current,q=>p(Math.ceil(q))]],ne=[];for(const[q,ae]of B){if(!q)continue;const me=()=>{const Ve=q.getBoundingClientRect().height;Ve>0&&ae(Ve)};me();const He=new ResizeObserver(me);He.observe(q),ne.push(He)}return()=>ne.forEach(q=>q.disconnect())},[]),k.useEffect(()=>{const B=d.current,ne=()=>{const me=d.current;me&&me.clientWidth>0&&g({w:me.clientWidth,h:me.clientHeight})};ne();const q=B?new ResizeObserver(ne):null;B&&q&&q.observe(B);const ae=()=>{const me=d.current;if(!me)return;const He=me.getBoundingClientRect();w(Math.max(0,Math.round(He.bottom-window.innerHeight)))};return ae(),window.addEventListener("resize",ae),window.addEventListener("scroll",ae,{passive:!0}),()=>{q==null||q.disconnect(),window.removeEventListener("resize",ae),window.removeEventListener("scroll",ae)}},[]);const f=e.packs.length,m=e.packs.some(B=>B.cls==="gold"),y=Cw[t],s=f>0?e.totalWagerLamports/BigInt(f):0n,T=wo(s,Zt[t]),A=Math.max(ir.empty.label.length,`+${ve(T)}`.length),$=Math.min(f,5),O=Math.ceil(f/$),W=10,be=Math.min(u.w,560),de=Math.min(O<=1?150:118,Math.floor((be-24-W*($-1))/$)),Te=Math.max(0,u.h-x),rt=Lu+h+bw,at=R+Zo+ww,gt=Math.max(0,Te-rt-at),_=Math.max(0,Te-rt-R-Zo-Pu),F=Math.ceil(A*Nu*dd)+_u,U=Math.floor((_-(O-1)*Ou)/O),M=Math.min(de,Math.max(Math.floor(U/Iu),F)),K=Math.round(M*Iu),Ce=$*M+($-1)*W,X=O*K+(O-1)*W,Ne=O>1&&X>gt?Math.max(Ou,Math.min(W,Math.floor((gt-O*K)/(O-1)))):W,oe=O*K+(O-1)*Ne,We=Math.max(rt,Math.min(Math.round((Te-oe)/2)-30,Te-R-Zo-Pu-oe)),qe=qt(Zt[t]).length,Ae=B=>Math.floor((M-_u)/(B*dd)),zt=Math.max(Nu,Math.min(Math.round(M*.18),Ae(A))),Ft=Math.min(Math.round(M*.115),Ae(qe)),pn=Ft>=gw,rr=Math.min(1,(be/2-xw)/(nl/2*vw)),Bt=()=>{l.current.forEach(B=>window.clearTimeout(B)),l.current=[]};k.useEffect(()=>{if(Bt(),window.matchMedia("(prefers-reduced-motion: reduce)").matches)return a("done"),Bt;const B=hw,ne=B+ld,q=ne+mi,ae=q+Su+f*Tu,me=I=>ae+I*Cu+Ar*Ru,Ve=me(f-1)+Ar+(m?Wi:0);l.current.push(window.setTimeout(()=>a("hold"),B),window.setTimeout(()=>{a("torn"),Nx()},ne),window.setTimeout(()=>a("spread"),q),window.setTimeout(()=>a("flip"),ae),window.setTimeout(()=>a("done"),Ve));for(let I=0;I<uw;I++)l.current.push(window.setTimeout(_x,B+I*pw));let V=!1;return e.packs.forEach((I,it)=>{const Ge=Eu(I),ie=me(it);l.current.push(window.setTimeout(Ge==="gold"?ui:Ge==="empty"?Ax:Lx,ie)),Ge==="gold"&&!V&&(V=!0,l.current.push(window.setTimeout(()=>i(!0),ie),window.setTimeout(()=>i(!1),ie+Wi)))}),e.totalPayoutLamports<e.totalWagerLamports&&l.current.push(window.setTimeout(Px,Ve)),Bt},[]);const Ln=()=>{if(Bt(),i(!1),r==="done"){n();return}a("done")},Pn=r==="hold",nn=r!=="enter"&&r!=="hold",Ue=r==="spread"||r==="flip"||r==="done",rn=r==="flip"||r==="done",ot=r==="done",On=r==="flip";return c.jsxs(c.Fragment,{children:[c.jsx(m0,{dim:f0}),c.jsxs("div",{ref:d,onClick:Ln,role:"button",tabIndex:0,"aria-label":"Reveal all cards",onKeyDown:B=>{(B.key==="Enter"||B.key===" "||B.key==="Spacebar")&&(B.preventDefault(),Ln())},style:{position:"absolute",top:0,left:0,right:"var(--vend-clear-r, 0px)",bottom:"max(var(--vend-panel-h, 0px), var(--vend-legal-h, 0px))",zIndex:y1,borderRadius:18,overflow:"hidden",cursor:"pointer",background:`radial-gradient(62% 56% at 50% 44%, rgba(${m&&rn?ir.gold.ray:"90,140,170"},${rn?.12:.05}) 0%, rgba(${m&&rn?ir.gold.ray:"90,140,170"},${rn?.05:.02}) 55%, rgba(0,0,0,0) 100%)`,transition:"background 600ms ease"},children:[c.jsx("div",{ref:j,style:{position:"absolute",top:Lu,left:0,right:0,zIndex:4,textAlign:"center",fontFamily:b.mono,fontSize:12,letterSpacing:"0.18em",color:b.dim,padding:"0 10px",lineHeight:"15px"},children:c.jsxs("span",{style:{display:"inline-block",padding:`${kw}px ${Ew}px`,borderRadius:999,background:"rgba(4,6,9,0.86)",color:b.dimLift},children:[c.jsx("span",{style:{whiteSpace:"nowrap"},children:f===1?"YOUR PACK":`YOUR ${f} PACKS`})," ",c.jsxs("span",{style:{whiteSpace:"nowrap"},children:["· ",e.tierLabel]})]})}),c.jsx("button",{type:"button",onClick:B=>{B.stopPropagation(),Bt(),n()},style:{...bn,position:"absolute",bottom:14+x,right:14,fontSize:12,padding:"0 16px",color:b.cyan,borderColor:b.cyan,background:"rgba(4,6,9,0.7)",zIndex:3},children:"SKIP · SHOW RESULT"}),c.jsxs("div",{"aria-hidden":!0,style:{position:"absolute",left:"50%",top:"38%",width:nl,height:Au,marginLeft:-nl/2,marginTop:-Au/2,zIndex:2,pointerEvents:"none",transform:`scale(${rr})`,transformOrigin:"center center"},children:[c.jsx("img",{src:y,alt:"",className:r==="enter"?"rip-pack-in":Pn?"rip-hold":nn&&!Ue?"rip-lip-tear":"",style:{position:"absolute",left:0,top:0,width:210,clipPath:"inset(0 0 87% 0)",transformOrigin:"14% 90%",opacity:Ue?0:1,zIndex:3}}),c.jsx("img",{src:y,alt:"",className:r==="enter"?"rip-pack-in":Pn?"rip-hold":nn&&!Ue?"rip-body-shake":"",style:{position:"absolute",left:0,top:0,width:210,clipPath:"inset(11% 0 0 0)",transform:Ue?"translateY(190px) rotate(-7deg) scale(0.92)":"translateY(0) rotate(0) scale(1)",opacity:Ue?0:1,transition:"transform 520ms cubic-bezier(0.5, 0, 0.75, 0.4), opacity 460ms ease",zIndex:2}}),!nn&&c.jsx("div",{className:"rip-shimmer",style:{position:"absolute",left:8,top:10,width:194,height:272,borderRadius:10,background:"linear-gradient(115deg, transparent 30%, rgba(255,255,255,0.18) 46%, rgba(255,255,255,0.05) 54%, transparent 70%)",backgroundSize:"250% 250%",zIndex:4}}),Pn&&c.jsx("div",{"aria-hidden":!0,className:"rip-anticipate",style:{position:"absolute",left:"50%",top:"50%",width:420,height:420,marginLeft:-210,marginTop:-210,borderRadius:"50%",border:"2px solid rgba(196,226,244,0.7)",boxShadow:"0 0 34px rgba(150,200,230,0.4), inset 0 0 46px rgba(150,200,230,0.26)",zIndex:1,pointerEvents:"none"}}),nn&&!Ue&&c.jsx("div",{className:"rip-seam",style:{position:"absolute",left:5,top:38,width:200,height:3,transformOrigin:"left center",background:"linear-gradient(90deg, transparent, rgba(255,235,190,0.95), transparent)",filter:"blur(1px)",zIndex:4}})]}),c.jsx("div",{className:o?"rip-freeze-hold":"",style:{position:"absolute",left:"50%",top:We,width:Ce,marginLeft:-Ce/2,height:oe,zIndex:1},children:e.packs.map((B,ne)=>{const q=Eu(B),ae=ir[q],me=ne%$,He=Math.floor(ne/$),Ve=me*(M+W),V=He*(K+Ne),I=Ce/2-Ve-M/2,it=760*.38-We-V-K/2,ie=(ne*37%17%9-4)*1.6,ke=ot||r==="flip",Wt=ot?0:ne*Tu,pe=ot?0:ne*Cu,st=On?q==="empty"?"rip-deflate":"rip-hit":"",an=Math.round(pe+Ar*Ru);return c.jsx("div",{style:{position:"absolute",left:Ve,top:V,width:M,height:K,perspective:700,transform:Ue?`translate(0px, 0px) rotate(${ie*.4}deg) scale(1)`:`translate(${I}px, ${it}px) rotate(${ie*4}deg) scale(0.24)`,opacity:Ue?1:0,transition:`transform ${Su}ms cubic-bezier(0.22, 1.15, 0.3, 1) ${Wt}ms, opacity 260ms ease ${Wt}ms`},children:c.jsxs("div",{className:st,style:{position:"absolute",inset:0,perspective:700,animationDelay:`${an}ms`},children:[q==="gold"&&c.jsx("div",{"aria-hidden":!0,className:"rip-rays",style:{position:"absolute",width:M*3.4,height:M*3.4,left:"50%",top:"50%",marginLeft:-M*3.4/2,marginTop:-M*3.4/2,background:`repeating-conic-gradient(rgba(${ae.ray},${ke?ae.rayAlpha:0}) 0deg 5deg, rgba(0,0,0,0) 5deg 16deg)`,maskImage:"radial-gradient(circle, rgba(0,0,0,0.9) 10%, rgba(0,0,0,0) 60%)",WebkitMaskImage:"radial-gradient(circle, rgba(0,0,0,0.9) 10%, rgba(0,0,0,0) 60%)",transition:`background 400ms ease ${pe}ms`}}),c.jsxs("div",{style:{position:"absolute",inset:0,transformStyle:"preserve-3d",transform:ke?"rotateY(0deg)":"rotateY(180deg)",transition:`transform ${Ar}ms cubic-bezier(0.3, 0.9, 0.32, 1.15) ${pe}ms`},children:[c.jsx("img",{src:`/skin/cards/${e.tier}-${q}.png`,alt:"",style:{position:"absolute",inset:0,width:"100%",height:"100%",objectFit:"cover",borderRadius:10,backfaceVisibility:"hidden",border:`2px solid ${q==="gold"?b.gold:"rgba(13,15,21,0.9)"}`,boxShadow:q==="gold"&&ke?`0 0 22px rgba(${ae.ray},0.55)`:"0 8px 18px rgba(0,0,0,0.45)",transition:`box-shadow 400ms ease ${pe}ms`}}),q==="empty"&&c.jsx("div",{"aria-hidden":!0,style:{position:"absolute",inset:0,borderRadius:10,backfaceVisibility:"hidden",background:"rgba(12, 15, 20, 0.32)",display:"flex",alignItems:"center",justifyContent:"center"},children:c.jsx("svg",{viewBox:"0 0 100 100",style:{width:"46%",height:"46%",opacity:.5},children:c.jsx("polygon",{points:"50,8 86,29 86,71 50,92 14,71 14,29",fill:"none",stroke:"#aab3bf",strokeWidth:"5"})})}),c.jsx("img",{src:"/skin/cards/back.png",alt:"",style:{position:"absolute",inset:0,width:"100%",height:"100%",objectFit:"cover",borderRadius:10,backfaceVisibility:"hidden",transform:"rotateY(180deg)",border:"2px solid rgba(13,15,21,0.9)"}})]}),c.jsxs("div",{className:"rip-card-value",style:{position:"absolute",left:0,right:0,bottom:Math.round(K*.06),textAlign:"center",fontFamily:b.mono,fontWeight:800,fontSize:zt,lineHeight:1.15,whiteSpace:"nowrap",overflow:"hidden",color:ae.color,background:q==="gold"?"linear-gradient(180deg, rgba(6,8,12,0.82) 0%, rgba(6,8,12,0.93) 100%)":void 0,borderRadius:q==="gold"?6:void 0,paddingTop:q==="gold"?2:void 0,paddingBottom:q==="gold"?3:void 0,textShadow:q==="gold"?"0 1px 2px rgba(0,0,0,1), 0 0 6px rgba(0,0,0,0.9)":"0 2px 8px rgba(0,0,0,0.9)",opacity:ke?1:0,transform:ke?"scale(1)":"scale(1.6)",transition:`opacity 240ms ease ${pe+Ar*.6}ms, transform 240ms cubic-bezier(0.2, 1.4, 0.3, 1) ${pe+Ar*.6}ms`},children:[B.multiplierBps===0n?ir.empty.label:`+${ve(B.payoutLamports)}`,pn&&c.jsx("div",{className:"rip-card-factor",style:{fontWeight:600,fontSize:Ft,lineHeight:1.25,whiteSpace:"nowrap",overflow:"hidden",opacity:B.multiplierBps===0n?0:.82},children:B.multiplierBps===0n?" ":qt(B.multiplierBps)})]})]})},B.packIndex)})}),o&&c.jsx("div",{"aria-hidden":!0,className:"rip-goldfreeze",style:{position:"absolute",inset:0,zIndex:2,pointerEvents:"none",background:`radial-gradient(58% 52% at 50% 46%, rgba(${ir.gold.ray},0.22) 0%, rgba(${ir.gold.ray},0.06) 42%, rgba(0,0,0,0) 74%)`}}),c.jsx("div",{ref:E,className:"rip-ribbon",style:{position:"absolute",left:0,right:0,bottom:Zo+x,textAlign:"center",fontFamily:b.mono,fontWeight:800,fontSize:30,color:e.totalPayoutLamports>=e.totalWagerLamports?b.gold:b.text,textShadow:"0 2px 10px rgba(0,0,0,0.85)",opacity:ot?1:0,transform:ot?"translateY(0)":"translateY(14px)",transition:"opacity 380ms ease, transform 380ms cubic-bezier(0.2, 1.1, 0.3, 1)"},children:c.jsxs("span",{className:"rip-ribbon-plate",children:[ve(e.totalPayoutLamports),c.jsxs("span",{style:be<Tw?{display:"block",fontSize:13,color:b.dim,marginTop:2}:{fontSize:13,color:b.dim,marginLeft:10},children:[qt(e.aggregateBps)," · NET"," ",e.totalPayoutLamports>=e.totalWagerLamports?`+${ve(e.totalPayoutLamports-e.totalWagerLamports)}`:`−${ve(e.totalWagerLamports-e.totalPayoutLamports)}`]}),c.jsx("div",{style:{fontFamily:b.mono,fontWeight:600,fontSize:11,letterSpacing:"0.24em",color:b.cyan,marginTop:8},children:"TAP TO CONTINUE"})]})})]})]})}const Lr=[11,10,9],Pa=[.12,.06,.02],_w=16;function Nw(e,t,n){const r={label:e,fs:Lr[0],ls:Pa[0]},a=n-_w;if(a<=0)return r;const o=(i,l,d)=>i.length*l*(dd+d)<=a;for(const i of Pa)if(o(e,Lr[0],i))return{label:e,fs:Lr[0],ls:i};for(const i of Lr)for(const l of Pa)if(o(t,i,l))return{label:t,fs:i,ls:l};return{label:t,fs:Lr[Lr.length-1],ls:Pa[Pa.length-1]}}function Aw({outcome:e,onCollect:t}){const[n,r]=k.useState(null),a=k.useRef(null),[o,i]=k.useState(0);k.useEffect(()=>{const s=a.current;if(!s)return;const T=()=>i(s.getBoundingClientRect().width);T();const A=new ResizeObserver(T);return A.observe(s),()=>A.disconnect()},[]);const l=k.useRef(null),[d,u]=k.useState(!1),[g,x]=k.useState(!1);k.useEffect(()=>{const s=l.current;if(!s||typeof ResizeObserver>"u")return;const T=()=>{const $=l.current;$&&u($.scrollHeight-$.clientHeight>T0)};T();const A=new ResizeObserver(T);return A.observe(s),()=>A.disconnect()},[]);const w=k.useRef(null),[E,R]=k.useState({rows:[],w:0}),C=e.packs.length;k.useEffect(()=>{const s=w.current;if(!s)return;const T=()=>{const $=w.current;if(!$)return;const O=getComputedStyle($),W=$.clientWidth-(parseFloat(O.paddingLeft)||0)-(parseFloat(O.paddingRight)||0);let be=0,de=0;const Te=Array.from($.querySelectorAll(".vend-chip"));for(const X of Te){const Ne=X,oe=getComputedStyle(Ne);de=Math.max(de,(parseFloat(oe.paddingLeft)||0)+(parseFloat(oe.paddingRight)||0)+(parseFloat(oe.borderLeftWidth)||0)+(parseFloat(oe.borderRightWidth)||0));const We=document.createTreeWalker(Ne,NodeFilter.SHOW_TEXT);let qe;for(;qe=We.nextNode();){if(!qe.textContent||!qe.textContent.trim())continue;const Ae=document.createRange();Ae.selectNodeContents(qe);for(const zt of Array.from(Ae.getClientRects()))be=Math.max(be,zt.width)}}if(W<=0||Te.length===0||be<=0)return;const rt=Math.ceil(be+de),at=Math.max(rt,b0+de),gt=Math.max(1,Math.floor((W+_a)/(rt+_a))),_=Math.max(1,Math.ceil(C/gt)),F=Math.floor(C/_),U=C%_,M=[];for(let X=0;X<_;X++)M.push(F+(X<U?1:0));const K=M[0]??1,Ce=Math.max(1,Math.min(at,Math.floor((W-_a*(K-1))/K)));R(X=>X.w===Ce&&X.rows.length===M.length&&X.rows.every((Ne,oe)=>Ne===M[oe])?X:{rows:M,w:Ce})};T();const A=new ResizeObserver(T);return A.observe(s),()=>A.disconnect()},[C]);const j=e.totalPayoutLamports>=e.totalWagerLamports,h=Nw(n===!0?"✓ ROUND VERIFIED · VIEW RECEIPT":n===!1?"! VERIFICATION MISMATCH · VIEW RECEIPT":"VERIFYING ROUND… · VIEW RECEIPT",n===!0?"✓ VERIFIED · RECEIPT":n===!1?"! MISMATCH · RECEIPT":"VERIFYING… · RECEIPT",o),p=h.label;k.useEffect(()=>{let s=!0;return(async()=>{try{const T=e.serverSeedHex.match(/.{2}/g);if(!T)throw new Error("bad seed hex");const A=new Uint8Array(T.map(W=>parseInt(W,16))),$=new Uint8Array(await crypto.subtle.digest("SHA-256",A));if(Array.from($).map(W=>W.toString(16).padStart(2,"0")).join("")!==e.serverSeedHashHex){s&&r(!1);return}for(const W of e.packs)if(await o0(A,W.packIndex,e.tier)!==W.roll){s&&r(!1);return}s&&r(!0)}catch{s&&r(!1)}})(),()=>{s=!1}},[e]);const f=k.useRef(null),[m,y]=k.useState({h:0,shift:0});return k.useEffect(()=>{const s=()=>{const A=f.current;if(!A)return;const $=A.getBoundingClientRect(),O=Math.max($.top,0),W=Math.min($.bottom,window.innerHeight);y({h:Math.max(0,Math.round(W-O)),shift:Math.round((O+W)/2-($.top+$.bottom)/2)})};s();const T=typeof ResizeObserver<"u"&&f.current?new ResizeObserver(s):null;return T&&f.current&&T.observe(f.current),window.addEventListener("resize",s),window.addEventListener("scroll",s,{passive:!0}),()=>{T==null||T.disconnect(),window.removeEventListener("resize",s),window.removeEventListener("scroll",s)}},[]),c.jsxs(c.Fragment,{children:[c.jsx(m0,{dim:p0}),c.jsx("div",{ref:f,style:{position:"absolute",top:0,left:"var(--vend-clear-l, 0px)",right:"var(--vend-clear-r, 0px)",bottom:"max(var(--vend-panel-h, 0px), var(--vend-legal-h, 0px))",display:"flex",alignItems:"center",justifyContent:"center",zIndex:w1},children:c.jsxs(O0,{dark:!0,style:{width:"min(430px, 92%)",maxHeight:m.h>0?Math.max(160,m.h-16):"92%",transform:m.shift!==0?`translateY(${m.shift}px)`:void 0,overflow:"hidden",display:"flex",flexDirection:"column",minHeight:0,position:"relative",border:"1px solid rgba(13,15,21,0.9)",boxShadow:"inset 0 1px 0 rgba(255,255,255,0.09), inset 0 -1px 0 rgba(0,0,0,0.45), 0 18px 40px rgba(0,0,0,0.5)"},children:[[{top:7,left:8},{top:7,right:8},{bottom:7,left:8},{bottom:7,right:8}].map((s,T)=>c.jsx("span",{"aria-hidden":!0,style:{position:"absolute",width:4,height:4,borderRadius:2,background:"rgba(122,134,152,0.5)",boxShadow:"inset 0 1px 1px rgba(0,0,0,0.6)",...s,zIndex:1}},T)),c.jsxs("div",{ref:l,className:`vend-receipt-scroll${d?"":" is-static"}${g?" is-scrolled":""}`,onScroll:s=>x(s.currentTarget.scrollTop>0),style:{flex:"1 1 auto",minHeight:0,overscrollBehavior:"contain"},children:[c.jsx("div",{style:{fontFamily:b.mono,fontSize:12,letterSpacing:"0.18em",color:b.dim,textAlign:"center"},children:e.goldCount>0?"GOLD VEND":e.totalPayoutLamports>0n?"PAID OUT":"NO RETURN"}),c.jsx("div",{style:{fontFamily:b.mono,fontWeight:800,fontSize:40,textAlign:"center",color:j?b.gold:b.text,margin:"6px 0 2px"},children:ve(e.totalPayoutLamports)}),c.jsxs("div",{style:{fontFamily:b.mono,fontSize:20,fontWeight:800,letterSpacing:"0.04em",color:j?b.gold:b.text,textAlign:"center",marginTop:2},children:["NET"," ",j?`+${ve(e.totalPayoutLamports-e.totalWagerLamports)}`:`−${ve(e.totalWagerLamports-e.totalPayoutLamports)}`]}),c.jsxs("div",{className:"vend-settled-meta",style:{fontFamily:b.mono,fontSize:13,color:b.dim,marginTop:6},children:[c.jsx("span",{className:"vend-nb",children:e.tierLabel}),c.jsx("span",{className:"vend-sep-vh",children:" · "}),c.jsxs("span",{className:"vend-nb",children:[ve(e.totalWagerLamports)," staked"]}),c.jsx("span",{className:"vend-sep-vh",children:" · "}),c.jsx("span",{className:"vend-nb",children:qt(e.aggregateBps)}),c.jsx("span",{className:"vend-sep-vh",children:" · "}),c.jsx("span",{style:{whiteSpace:"nowrap"},children:e.goldCount>0?`${e.goldCount} GOLD`:"no gold"})]}),c.jsx("div",{ref:w,className:"vend-chiprow",style:{display:"flex",gap:_a,margin:"14px 0",...E.rows.length>0?{flexDirection:"column",alignItems:"center"}:{flexWrap:"wrap",justifyContent:"center"}},children:E.rows.length>0?(()=>{let s=0;return E.rows.map((T,A)=>{const $=e.packs.slice(s,s+T);return s+=T,c.jsx("div",{className:"vend-chipline",style:{display:"flex",gap:_a,justifyContent:"center"},children:$.map(O=>c.jsx(sd,{pack:O,width:E.w},O.packIndex))},A)})})():e.packs.map(s=>c.jsx(sd,{pack:s},s.packIndex))}),c.jsxs("details",{ref:a,style:{marginTop:12},children:[c.jsx("summary",{style:{fontFamily:b.mono,fontSize:h.fs,letterSpacing:`${h.ls}em`,color:n===!0?b.cyan:n===!1?"#e5484d":b.faint,cursor:"pointer",whiteSpace:"nowrap"},children:p}),c.jsxs("div",{style:{fontFamily:b.mono,fontSize:11,color:b.dim,lineHeight:1.7,marginTop:8,wordBreak:"break-all"},children:[c.jsxs("div",{children:["round: ",e.roundIdHex]}),c.jsxs("div",{children:["seed hash (shown before the vend): ",e.serverSeedHashHex]}),c.jsxs("div",{children:["seed (revealed now): ",e.serverSeedHex]}),c.jsxs("div",{style:{marginTop:6},children:['each pack i draws roll = SHA-256(seed, "VENDPACK:',e.tier,'", i, attempt) mod 100000 and reads the ',e.tier.toUpperCase()," machine's fixed public prize table:"]}),e.packs.map(s=>c.jsxs("div",{children:["pack ",s.packIndex+1,": roll ",s.roll.toString()," → ",s.prizeId," (",qt(s.multiplierBps),") →"," ",ve(s.payoutLamports)]},s.packIndex))]})]})]}),c.jsx("button",{type:"button",onClick:t,className:"vend-collect",style:{...bn,boxShadow:["inset 0 1px 0 rgba(255,255,255,0.14)","inset 0 -3px 5px rgba(0,0,0,0.55)",`0 ${It}px 0 #05070a`,`0 ${It+1}px 0 rgba(0,240,255,0.28)`,`0 ${It+2}px 8px rgba(0,0,0,0.62)`,"0 0 18px rgba(0,240,255,0.22)"].join(", "),flex:"0 0 auto",width:"100%",marginTop:12,fontSize:15,padding:"13px 0",borderColor:b.cyan,background:`linear-gradient(0deg, ${b.cyanDim}, ${b.cyanDim}), rgba(8,11,16,0.94)`,color:b.cyan,letterSpacing:"0.1em"},children:"COLLECT"})]})})]})}function Lw(){const e=Bx(),t=dw(),[n,r]=k.useState(!1),a=k.useRef(null),[o,i]=k.useState(!0),[l,d]=k.useState(!1),[u,g]=k.useState(null),x=k.useRef(null),w=v=>{x.current=v,g(v)},[E,R]=k.useState(!0),[C,j]=k.useState(!1);k.useEffect(()=>{if(!n)return;d(!1);const v=()=>{const z=a.current;z&&i(z.scrollHeight-z.clientHeight>T0)};v(),window.addEventListener("resize",v);let L=null;return typeof ResizeObserver<"u"&&a.current&&(L=new ResizeObserver(v),L.observe(a.current)),()=>{window.removeEventListener("resize",v),L==null||L.disconnect()}},[n,o]);const{state:h}=e,[p,f]=k.useState(h.selectedTier),m=h.phase.kind,y=p,s=k.useRef(null),[T,A]=k.useState([]),[$,O]=k.useState(null),W=h.packCount,be=v=>{m==="ready"&&A(L=>{if(L.includes(v))return L.filter(Z=>Z!==v);const z=[...L,v];for(;z.length>W;)z.shift();return z})};k.useEffect(()=>{A(v=>v.length>W?v.slice(0,W):v)},[W]);const[de,Te]=k.useState(null),rt=v=>{m==="ready"&&Te(L=>L===v?null:v)},at=v=>{m!=="ready"||de===null||(be(de*yn+v),Te(null))},gt=()=>{A([]),Te(null)},[_,F]=k.useState(()=>typeof window<"u"&&window.matchMedia(qs).matches);k.useEffect(()=>{const v=window.matchMedia(qs),L=()=>F(v.matches);return L(),v.addEventListener("change",L),()=>v.removeEventListener("change",L)},[]);const[U,M]=k.useState(()=>typeof window<"u"&&window.matchMedia(ou).matches);k.useEffect(()=>{const v=window.matchMedia(ou),L=()=>M(v.matches);return L(),v.addEventListener("change",L),()=>v.removeEventListener("change",L)},[]);const[K,Ce]=k.useState(()=>typeof window<"u"&&mu(window.innerWidth,window.innerHeight));k.useEffect(()=>{const v=()=>Ce(mu(window.innerWidth,window.innerHeight));return v(),window.addEventListener("resize",v),window.addEventListener("orientationchange",v),()=>{window.removeEventListener("resize",v),window.removeEventListener("orientationchange",v)}},[]);const[X,Ne]=k.useState(()=>typeof window<"u"&&window.matchMedia(au).matches);k.useEffect(()=>{const v=window.matchMedia(au),L=()=>Ne(v.matches);return L(),v.addEventListener("change",L),()=>v.removeEventListener("change",L)},[]);const oe=k.useRef(null),We=k.useRef(null),qe=k.useRef(null),Ae=k.useRef(null),[zt,Ft]=k.useState(0),[pn,rr]=k.useState(0),[Bt,Ln]=k.useState(0),[Pn,nn]=k.useState(0),[Ue,rn]=k.useState(0),[ot,On]=k.useState(xu),B=!U&&!_&&zt>=nw,ne=!X&&!U,q=ne&&K,ae=q&&B,me=ne&&zt>0&&zt*ge.w-24<P1;k.useEffect(()=>{if(typeof ResizeObserver>"u")return;const v=new ResizeObserver(L=>{for(const z of L){const Z=z.target.getBoundingClientRect();if(z.target===oe.current){Ft(z.target.offsetWidth);const J=s.current,le=He.current;if(J&&le){const xt=qh(le),Le=Ys(J,le),dt=xt.x+Le.x,je=dt+Le.w,Ze=wu-dt,ct=wu-(window.innerWidth-je);On(Math.max(xu,Math.round(Math.max(Ze,ct))))}}else if(z.target===Ae.current||z.target===s.current){const J=Q1(Ae.current,s.current);J>0&&nn(J)}else if(z.target===qe.current){Ln(Math.round(Z.height));const J=z.target,le=getComputedStyle(J);rn(J.clientWidth-(parseFloat(le.paddingLeft)||0)-(parseFloat(le.paddingRight)||0))}else z.target===We.current&&rr(Math.round(Z.height))}});return oe.current&&v.observe(oe.current),We.current&&v.observe(We.current),qe.current&&v.observe(qe.current),Ae.current&&v.observe(Ae.current),s.current&&v.observe(s.current),()=>v.disconnect()},[X,B,_,m]),k.useEffect(()=>{(!_||X)&&nn(0)},[_,X]);const He=k.useRef(null),Ve=k.useRef(null),V=X?Bi.portrait:Bi.wide,[I,it]=k.useState(null),Ge=k.useRef(I);Ge.current=I,k.useEffect(()=>{const v=He.current,L=oe.current;if(!v||!L)return;const z=()=>{const J=Ys(L,v);if(J.w<2||J.h<2)return;const le={x:J.x+J.w*Re.left,y:J.y+J.h*Re.top,w:J.w*Re.width,h:J.h*Re.height},xt=qh(v),Le=s.current?Ys(s.current,v):{x:0,y:0},dt={x:-Yo,y:-Yo,w:v.clientWidth+Yo*2,h:v.clientHeight+Yo*2},je=le.x+le.w*(ne?A1:.5),Ze={frame:c1(V,le,dt,je,ne?d1:void 0),pad:{w:xt.w,h:xt.h},stage:{x:Le.x,y:Le.y},hero:je-(le.x+le.w/2)},ct=Ge.current,sn=(hs,us)=>Math.abs(hs-us)<.5;ct&&sn(ct.frame.bg.x,Ze.frame.bg.x)&&sn(ct.frame.bg.y,Ze.frame.bg.y)&&sn(ct.frame.bg.w,Ze.frame.bg.w)&&sn(ct.pad.w,Ze.pad.w)&&sn(ct.pad.h,Ze.pad.h)&&sn(ct.stage.x,Ze.stage.x)&&sn(ct.stage.y,Ze.stage.y)||(Ge.current=Ze,it(Ze))};z(),window.addEventListener("resize",z);let Z=null;return typeof ResizeObserver<"u"&&(Z=new ResizeObserver(z),Z.observe(v),Z.observe(L)),()=>{window.removeEventListener("resize",z),Z==null||Z.disconnect()}},[X,B,pn,Bt,ot,V,ne]);const[ie,ke]=k.useState(()=>typeof window<"u"&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches),Wt=k.useRef(null);k.useEffect(()=>{if(!ie)return;const v=He.current,L=Wt.current;if(!v)return;const z=s.current,Z=Ve.current;let J=0,le=!1,xt=!1,Le=Qh(Za,0);const dt=At=>{L&&(L.style.opacity=String(Math.max(0,1-At/i0)));const gc=u1(Le,Qh(Za,At),ed);Le=gc,v.style.setProperty("--vend-tl",gc.toFixed(4)),v.style.setProperty("--vend-neon",At<Ks?"0":String(Math.min(1,(At-Ks)/(qa-Ks))));const B0=At<=qa?0:p1(s1,Math.min(1,(At-qa)/s0)),vc=At-(Vh-Gh),W0=Math.max(0,Math.min(1,vc/Gh));v.style.setProperty("--vend-open-ui",String(W0));const Er=Ge.current;if(Er){const xc=f1(Er.frame,Er.pad,B0);Z&&(Z.style.transform=Zh(xc,0,0));const U0=1-Math.max(0,Math.min(1,vc/qx));z&&(z.style.transform=Zh(xc,Er.stage.x,Er.stage.y,Er.hero*U0))}},je=()=>{le||(le=!0,cancelAnimationFrame(J),window.removeEventListener("pointerdown",je,!0),window.removeEventListener("keydown",je,!0),L&&(L.style.opacity="0",L.style.pointerEvents="none"),Z&&(Z.style.transform="translateZ(0)"),z&&(z.style.transform="translateZ(0)"),v.style.removeProperty("--vend-neon"),v.style.removeProperty("--vend-open-hint"),v.style.setProperty("--vend-tl","1"),v.style.setProperty("--vend-open-ui","1"),ke(!1))};let Ze=0,ct=0;const sn=At=>{if(Ze+=Math.min(Jx,Math.max(0,At-ct)),ct=At,dt(Ze),Ze>=Vh){je();return}J=requestAnimationFrame(sn)};dt(0),window.addEventListener("pointerdown",je,!0),window.addEventListener("keydown",je,!0);const hs=()=>{xt||le||(ct=performance.now(),J=requestAnimationFrame(sn))};Promise.race([r1,new Promise(At=>setTimeout(At,Math.max(e1,a1)))]).then(hs);const us=window.setTimeout(()=>{xt||v.style.setProperty("--vend-open-hint","1")},o1);return v.style.setProperty("--vend-open-hint","0"),()=>{xt=!0,window.clearTimeout(us),cancelAnimationFrame(J),window.removeEventListener("pointerdown",je,!0),window.removeEventListener("keydown",je,!0)}},[ie]),k.useEffect(()=>{if(ie||t)return;const v=He.current;if(!v)return;let L=0,z=0;const Z=()=>{const J=performance.now(),le=xt=>{const Le=xt-J;let dt=0;Le<Ra?dt=Yh*(Le/Ra):Le<Ra+Xs&&(dt=Yh*(1-(Le-Ra)/Xs)),v.style.setProperty("--vend-tl",(1-dt).toFixed(4)),Le<Ra+Xs?L=requestAnimationFrame(le):(v.style.setProperty("--vend-tl","1"),z=window.setTimeout(Z,Xh))};L=requestAnimationFrame(le)};return v.style.setProperty("--vend-tl","1"),z=window.setTimeout(Z,Xh),()=>{window.clearTimeout(z),cancelAnimationFrame(L),v.style.setProperty("--vend-tl","1")}},[ie,t]),k.useEffect(()=>{B||(A([]),Te(null))},[B]),k.useEffect(()=>{(m==="vending"||m==="settled")&&(A([]),Te(null)),m==="ready"&&O(null)},[m]),k.useEffect(()=>{m==="vending"&&j(!1),(m==="vending"||m==="settled")&&r(!1)},[m]);const pe=$r.length,[st,an]=k.useState(0),Ut=(st%pe+pe)%pe,on=v=>{f(v),e.setTier(v),A([]),Te(null)},fn=v=>{if(v===p||m==="vending")return;let z=$r.indexOf(v)-Ut;z>pe/2&&(z-=pe),z<-pe/2&&(z+=pe),an(st+z),on(v)},mn=v=>{if(m==="vending")return;const L=$r[((st+v)%pe+pe)%pe];an(st+v),on(L)};k.useEffect(()=>{const v=L=>{if(L.key==="Escape"){r(!1);return}const z=L.target;z&&/^(INPUT|SELECT|TEXTAREA)$/.test(z.tagName)||(L.key==="ArrowLeft"?mn(-1):L.key==="ArrowRight"&&mn(1))};return window.addEventListener("keydown",v),()=>window.removeEventListener("keydown",v)},[st,m]),k.useEffect(()=>{const v=L=>{if(!B||m!=="ready"||n||L.metaKey||L.ctrlKey||L.altKey)return;const z=L.target;if(z&&/^(INPUT|SELECT|TEXTAREA)$/.test(z.tagName))return;const Z=L.key.toUpperCase(),J=Dr.indexOf(Z);if(J>=0){L.preventDefault(),rt(J);return}const le=Number(L.key);Number.isInteger(le)&&le>=1&&le<=yn&&de!==null&&(L.preventDefault(),at(le-1))};return window.addEventListener("keydown",v),()=>window.removeEventListener("keydown",v)},[B,m,de,W,T,n]);const lt=h.phase.kind==="settled"?h.phase.outcome:null,se=lt!==null&&E&&!t&&!C&&lt.packs.length>0,vt=se&&lt?h.balanceLamports-lt.totalPayoutLamports:h.balanceLamports,Vt=se?h.history.slice(1):h.history,Nt=lt===null?0:se?f0:p0,ar=k.useMemo(()=>h.phase.kind==="settled"?h.phase.outcome.packs:h.dispensed,[h]),is=k.useRef(null),[Co,M0]=k.useState(0);k.useEffect(()=>{const v=is.current;if(!v||typeof ResizeObserver>"u")return;const L=()=>{const Z=is.current;if(!Z)return;const J=getComputedStyle(Z),le=Z.clientWidth-(parseFloat(J.paddingLeft)||0)-(parseFloat(J.paddingRight)||0),xt=parseFloat(J.columnGap||J.gap)||0;let Le=0;for(const je of Array.from(Z.querySelectorAll(".vend-chip")))Le=Math.max(Le,je.offsetWidth);if(le<=0||Le<=0)return;const dt=Math.max(1,Math.floor((le+xt)/(Le+xt)));M0(je=>je===dt?je:dt)};L();const z=new ResizeObserver(L);return z.observe(v),()=>z.disconnect()},[m,_,X,ar.length]);const oc=k.useMemo(()=>Co>0&&ar.length>Co?ar.slice(-Co):ar,[ar,Co]),ss=h.phase.kind==="settled"?h.phase.outcome.packCount:h.packCount,ls=m!=="settled"&&ar.length>0||m==="ready"&&B&&!ae||m==="vending"||_,D0=m==="ready"&&!ls,ds=c.jsx("button",{type:"button",onClick:()=>r(v=>!v),disabled:m==="settled","aria-label":"How it works","aria-expanded":n,className:"vend-hwkey",style:{...bn,borderRadius:22,fontSize:16,color:"var(--sk-ink)",opacity:m==="settled"?.4:1},children:"?"}),$0=$r.map(v=>c.jsxs("div",{className:"vend-console-key",children:[c.jsx("span",{"aria-hidden":!0,className:"vend-console-lamp",style:{background:p===v?k1:v0,boxShadow:p===v?S1:T1}}),c.jsx(Nr,{onClick:()=>fn(v),active:p===v,disabled:m==="vending",children:v.toUpperCase()})]},v)),H0=c.jsxs(c.Fragment,{children:[c.jsx("span",{className:"vend-cap-line",children:ja[p]}),c.jsx("span",{className:"vend-sep-vh",children:" · "}),c.jsxs("span",{className:"vend-cap-line",children:[`1 IN ${mr[p]}`,c.jsx("span",{className:"vend-cap-long",children:" VENDS GOLD"}),` · UP TO ${qt(Zt[p]).replace(".00x","x")}`]})]}),cs=c.jsxs(Nr,{onClick:()=>R(v=>!v),active:E,ariaLabel:"Toggle pack-rip cutscene",grow:!0,children:["CUTSCENE · ",E?"ON":"OFF"]}),ic=c.jsx("button",{type:"button",className:"vend-cta",onClick:()=>{m==="vending"?e.skipReveal():(O(ku(T,h.packCount)),e.vendPacks())},disabled:m!=="vending"&&!e.canVend,style:(()=>{const v=m==="vending"||e.canVend;return{...bn,fontSize:16,fontWeight:800,letterSpacing:"0.1em",padding:"16px 0",display:"flex",alignItems:"center",justifyContent:"center",gap:4,borderColor:"var(--sk-line)",background:v?nd:`linear-gradient(180deg, ${c0} 0, rgba(255,255,255,0) 3px), linear-gradient(180deg, var(--sk-face) 0%, var(--sk-lo) 100%)`,boxShadow:v?["0 0 0 2px var(--sk-accent)","0 0 16px var(--sk-accent-dim)",`inset 0 1.5px 0 ${h0}`,"inset 0 0 0 1px rgba(255,255,255,0.20)","inset 0 -5px 6px var(--sk-shade)",`0 ${It+1}px 0 var(--sk-cap-edge)`,`0 ${It+2}px 0 var(--sk-line)`,`0 ${It+4}px 10px var(--sk-cap-contact)`].join(", "):["inset 0 1.5px 0 rgba(255,255,255,0.55)","inset 0 -3px 4px var(--sk-shade)",`0 ${It}px 0 var(--sk-cap-edge)`,`0 ${It+1}px 0 var(--sk-line)`,`0 ${It+2}px 6px var(--sk-cap-contact)`].join(", "),color:v?"var(--sk-ink)":"var(--sk-ink-soft)",opacity:v?1:.72}})(),children:m==="vending"?c.jsxs("span",{className:"vend-cta-label",children:[c.jsx("span",{className:"vend-cta-phrase",children:"SKIP"}),c.jsx("span",{className:"vend-cta-sep",children:" · "}),c.jsx("span",{className:"vend-cta-phrase",children:"SHOW ALL PACKS"})]}):c.jsxs(c.Fragment,{children:[c.jsxs("span",{className:"vend-balance vend-cta-label",children:[c.jsx("span",{className:"vend-cta-phrase",children:`VEND ${h.packCount} PACK${h.packCount>1?"S":""}`}),c.jsx("span",{className:"vend-cta-sep",children:" · "})]}),c.jsx(La,{size:16,children:ve(e.totalCostLamports)})]})}),sc=m==="ready"&&e.totalCostLamports>0n&&e.totalCostLamports>h.balanceLamports,lc="TOTAL EXCEEDS BALANCE · LOWER PACKS OR PRICE",dc=()=>{const v=x.current;if(v===null)return;const L=Wx(v);L!==null&&e.setWager(L),w(null)},cc=c.jsxs("div",{className:"vend-stepper-row",style:{display:"flex",gap:8,alignItems:"center"},children:[c.jsx(Nr,{onClick:()=>{const v=h.wagerPerPackLamports,L=[...yo].reverse().find(z=>z<v);L&&e.setWager(L)},disabled:m==="vending",ariaLabel:"Lower pack price",children:"−"}),c.jsx("input",{type:"text",inputMode:"decimal","aria-label":"Pack price",value:u??ve(h.wagerPerPackLamports),disabled:m==="vending",className:"vend-priceinput",autoComplete:"off",spellCheck:!1,style:Uh,onFocus:v=>{w(ve(h.wagerPerPackLamports)),v.currentTarget.select()},onChange:v=>w(v.target.value),onKeyDown:v=>{v.key==="Enter"?(v.preventDefault(),dc(),v.currentTarget.blur()):v.key==="Escape"&&(v.stopPropagation(),w(null),v.currentTarget.blur())},onBlur:dc}),c.jsx(Nr,{onClick:()=>{const v=h.wagerPerPackLamports,L=yo.find(z=>z>v);L&&e.setWager(L)},disabled:m==="vending",ariaLabel:"Raise pack price",children:"+"})]}),j0=X||me?"count":"short",hc=c.jsxs("div",{className:"vend-stepper-row",style:{display:"flex",gap:8,alignItems:"center"},children:[c.jsx(Nr,{onClick:()=>e.setPackCount(h.packCount-1),disabled:m==="vending"||h.packCount<=zi,ariaLabel:"Fewer packs",children:"−"}),c.jsx("select",{"aria-label":"Packs this vend",value:h.packCount,onChange:v=>e.setPackCount(Number(v.target.value)),disabled:m==="vending",className:"vend-select",style:Uh,children:Array.from({length:wn},(v,L)=>L+1).map(v=>c.jsx("option",{value:v,style:Ux,children:j0==="count"?`${v}`:`${v} PACK${v>1?"S":""}`},v))}),c.jsx(Nr,{onClick:()=>e.setPackCount(h.packCount+1),disabled:m==="vending"||h.packCount>=wn,ariaLabel:"More packs",children:"+"})]}),Ro=T.map(Ql);de!==null&&Ro.push(`${Dr[de]}_`);const uc=c.jsx("span",{className:`vend-led${Ro.length>0?"":" is-empty"}`,role:"status","aria-label":"Slot codes entered",children:Ro.length>0?Ro.join(" · "):"ENTER CODE"}),pc=c.jsxs("span",{className:"vend-code-count",children:[T.length,"/",W]}),fc=c.jsx("button",{type:"button",className:"vend-key vend-key-clear",onClick:gt,disabled:T.length===0&&de===null,"aria-label":"Clear slot codes",children:"CLEAR"}),mc=c.jsx("span",{className:"vend-codehint",children:"pick where your packs come from · your odds are the same either way"}),z0=ae||Ue<=0?yn:Math.max(0,Math.min(yn,Math.floor((Ue-(Dr.length*Mn+(Dr.length-1)*jr+uu)+jr)/(Mn+jr)))),F0=c.jsxs("div",{className:"vend-keypad",children:[Dr.map((v,L)=>c.jsx("button",{type:"button",className:"vend-key vend-key-row",onClick:()=>rt(L),"aria-label":`Shelf ${v}`,"aria-pressed":de===L,disabled:m!=="ready",children:v},v)),c.jsx("span",{"aria-hidden":!0,className:"vend-keypad-gap"}),Array.from({length:z0},(v,L)=>c.jsx("button",{type:"button",className:"vend-key vend-key-col",onClick:()=>at(L),"aria-label":`Column ${L+1}`,disabled:m!=="ready"||de===null,children:L+1},L))]});return U?c.jsxs("div",{className:"vend-rotate-gate",role:"alert",children:[c.jsx("style",{children:`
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
        `}),c.jsxs("div",{className:"vend-rotate-plate",children:[c.jsx("span",{"aria-hidden":!0,className:"vend-rotate-screw is-l"}),c.jsx("span",{"aria-hidden":!0,className:"vend-rotate-screw is-r"}),c.jsx("span",{className:"vend-rotate-mark",children:"AUTOMAT"}),c.jsxs("span",{"aria-hidden":!0,className:"vend-rotate-glyph",children:[c.jsx("span",{className:"vend-rotate-arc"}),c.jsx("span",{className:"vend-rotate-phone"}),c.jsx("span",{className:"vend-rotate-arrow"})]}),c.jsx("div",{className:"vend-rotate-title",children:"TURN YOUR PHONE UPRIGHT"}),c.jsxs("div",{className:"vend-rotate-body",children:["AUTOMAT needs a taller screen than this one. Rotate to portrait and the machine is back, exactly"," ","where"," ","you"," ","left"," ","it."]}),c.jsx("span",{"aria-hidden":!0,className:"vend-rotate-hair"})]})]}):c.jsxs("div",{ref:He,className:`vend-root${ie?" vend-opening":""}${ne?" vend-attached":""}${q?" vend-wide":""}`,style:{"--tier-led":Lt[y].led,"--room-scrim-near":l0(Lt[y].scrim),"--room-scrim-far":d0(Lt[y].scrim),"--room-glow":Lt[y].glow,"--tier-panel":`url("/skin/panel-${y}.png")`,"--tier-plaque-top":Mt[y].plaqueTop,"--tier-plaque-bottom":Mt[y].plaqueBottom,"--tier-key-top":Mt[y].keyTop,"--tier-key-bottom":Mt[y].keyBottom,"--tier-frame":Mt[y].frame,"--tier-label":Mt[y].label,"--sk-face":ee[y].face,"--sk-hi":ee[y].hi,"--sk-lo":ee[y].lo,"--sk-deep":ee[y].deep,"--sk-line":ee[y].line,"--sk-ink":ee[y].ink,"--sk-ink-soft":ee[y].inkSoft,"--sk-accent":ee[y].accent,"--sk-accent-dim":ee[y].accentDim,"--sk-shade":ee[y].shade,"--sk-screw-hi":ee[y].screwHi,"--sk-screw-lo":ee[y].screwLo,"--sk-well-rim":ee[y].wellRim,"--sk-cap-edge":ee[y].capEdge,"--sk-cap-contact":ee[y].capContact,"--vend-arrow-inset":`${ot}px`,...pn>0?{"--vend-strip":`${pn}px`}:null,"--vend-panel-h":!X&&B&&!ae&&Bt>0?`${Bt+8}px`:"0px","--vend-legal-h":`${Pn}px`,minHeight:"100dvh",boxSizing:"border-box",position:"relative",background:["radial-gradient(120% 95% at 50% 45%, rgba(0,0,0,0) 58%, rgba(4,5,8,0.55) 100%)",`radial-gradient(460px 260px at 50% 8%, ${Lt[y].spillTop} 0%, rgba(0,0,0,0) 70%)`,`radial-gradient(760px 240px at 50% 86%, ${Lt[y].spillBottom} 0%, rgba(0,0,0,0) 62%)`,`radial-gradient(1100px 760px at 50% 46%, #0d1119 0%, ${b.room} 58%, #050609 100%)`].join(", "),color:b.text,fontFamily:b.sans,display:"flex",justifyContent:"center",padding:"28px 16px 40px"},children:[c.jsx("div",{ref:Ve,"aria-hidden":!0,className:"vend-roomcam",style:{position:"absolute",inset:0,transformOrigin:"0 0",pointerEvents:"none"},children:I?c.jsxs("div",{style:{position:"absolute",left:I.frame.bg.x,top:I.frame.bg.y,width:I.frame.bg.w,height:I.frame.bg.h,backgroundImage:`url(${V.src})`,backgroundSize:"100% 100%",backgroundRepeat:"no-repeat"},children:[c.jsx("div",{style:{position:"absolute",inset:0,background:h1(I.frame)}}),c.jsx("div",{style:{position:"absolute",left:I.frame.niche.x-I.frame.bg.x-I.frame.niche.w*.4,top:I.frame.niche.y-I.frame.bg.y-I.frame.niche.h*.3,width:I.frame.niche.w*1.8,height:I.frame.niche.h*1.8,background:"radial-gradient(50% 46% at 50% 50%, var(--room-glow) 0%, rgba(0,0,0,0) 70%)"}}),c.jsx("div",{className:"vend-tl-dark",style:{position:"absolute",inset:0,background:`rgba(8,10,14,${Zx})`}}),c.jsx("div",{style:{position:"absolute",left:I.frame.body.x-I.frame.bg.x-I.frame.body.w*.45,top:I.frame.body.y-I.frame.bg.y+I.frame.body.h-I.frame.body.h*.1,width:I.frame.body.w*1.9,height:I.frame.body.h*.3,background:"radial-gradient(50% 50% at 50% 42%, rgba(255,196,124,0.20) 0%, rgba(255,180,110,0.09) 46%, rgba(0,0,0,0) 72%)"}}),c.jsx("div",{className:"vend-tl-pool",style:{position:"absolute",left:I.frame.niche.x-I.frame.bg.x,top:I.frame.niche.y-I.frame.bg.y-I.frame.niche.h*.14,width:I.frame.niche.w,height:I.frame.niche.h*1.14,background:`radial-gradient(58% 62% at 50% 8%, ${l1} 0%, rgba(255,190,110,0.12) 44%, rgba(0,0,0,0) 74%)`}}),c.jsx("div",{"aria-hidden":!0,style:{position:"absolute",inset:0,pointerEvents:"none",background:[`linear-gradient(to right, ${b.room} 0%, rgba(7,9,13,0) ${za}%, rgba(7,9,13,0) ${100-za}%, ${b.room} 100%)`,`linear-gradient(to bottom, ${b.room} 0%, rgba(7,9,13,0) ${za}%, rgba(7,9,13,0) ${100-za}%, ${b.room} 100%)`].join(", ")}})]}):c.jsx("div",{style:{position:"absolute",inset:0,backgroundImage:`url(${V.src})`,backgroundSize:Vx,backgroundPosition:Gx,backgroundRepeat:"no-repeat"}})}),ie&&c.jsx("div",{"aria-hidden":!0,className:"vend-openfade",ref:Wt}),ie&&c.jsxs("div",{"aria-hidden":!0,className:"vend-skiphint",children:[c.jsx("span",{className:"vend-skiphint-tap",children:"TAP TO SKIP"}),c.jsx("span",{className:"vend-skiphint-click",children:"CLICK TO SKIP"})]}),c.jsx("style",{children:`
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
        ${tu.map(([v,L])=>`@property ${v} { syntax: '<color>'; inherits: true; initial-value: ${L}; }`).join(`
        `)}
        .vend-root {
          transition: ${tu.map(([v])=>`${v} ${C1}ms ${R1}`).join(", ")};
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
          transform: translateY(${eu}px);
          box-shadow: ${v1} !important;
          filter: brightness(0.955);
        }
        /* R7 · nit (d). See CTA_LINE_PX. */
        .vend-cta { line-height: ${g0}px; }
        .vend-cta .vend-ledwell { line-height: ${b1}px; }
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
          transform: translateY(${eu}px);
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
             · ${Zs}px of bottom padding, deliberately LONGER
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
          padding-bottom: ${Zs}px;
          /* R16 · item 8. The card gives the copy 16px on the LEFT and this
             box gave it 0 on the right, so every line ran straight into the
             8px thumb with no gutter at all. 14px reads symmetrical against
             the card's own padding and leaves 6px of air to the thumb. */
          padding-right: ${W1}px;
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
             and the last line is protected by ${Zs}px of
             padding rather than by the mask. */
          -webkit-mask-image: linear-gradient(180deg, #000 0, #000 calc(100% - ${Na}px), rgba(0, 0, 0, 0) 100%);
          mask-image: linear-gradient(180deg, #000 0, #000 calc(100% - ${Na}px), rgba(0, 0, 0, 0) 100%);
        }
        .vend-help-scroll.is-scrolled {
          -webkit-mask-image: linear-gradient(180deg, rgba(0, 0, 0, 0) 0, #000 ${iu}px, #000 calc(100% - ${Na}px), rgba(0, 0, 0, 0) 100%);
          mask-image: linear-gradient(180deg, rgba(0, 0, 0, 0) 0, #000 ${iu}px, #000 calc(100% - ${Na}px), rgba(0, 0, 0, 0) 100%);
        }
        /* Rounded away: see HELP_OVERFLOW_ROUND_PX. */
        .vend-help-scroll.is-static { overflow-y: hidden; padding-right: 0; }
        .vend-help-scroll::-webkit-scrollbar { width: ${su}px; }
        .vend-help-scroll::-webkit-scrollbar-track { background: transparent; }
        .vend-help-scroll::-webkit-scrollbar-thumb {
          /* R17 nit. Solid --sk-line is the same ink the card's own borders are
             drawn in, so the thumb read as a structural element of the panel
             rather than as a position indicator on it. Same token, 55% of it.
             The solid value stays as the first declaration for engines with no
             color-mix. */
          background: var(--sk-line);
          background: color-mix(in srgb, var(--sk-line) 55%, transparent);
          border-radius: ${su/2}px;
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
          padding-right: ${Js+6}px;
          padding-bottom: ${U1}px;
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
        .vend-receipt-scroll::-webkit-scrollbar { width: ${Js}px; }
        .vend-receipt-scroll::-webkit-scrollbar-track { background: transparent; }
        .vend-receipt-scroll::-webkit-scrollbar-thumb {
          background: rgba(122, 134, 152, 0.55);
          border-radius: ${Js/2}px;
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
          margin-left: ${D1}px;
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
          transition: opacity ${i1}ms ease;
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
          margin-right: calc(var(--vend-cab) * ${(oa+ge.w).toFixed(5)});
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
          left: calc(var(--vend-cab) * ${L1.toFixed(6)});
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
           body starts ${(Re.left*100).toFixed(1)}% of the canvas
           further in. Half of that inset is exactly how far off centre the
           card sat: measured 24.3px at 1366x768, 26.8 at 1440x900, 28.8 at
           1920x1080. Giving the overlay the same inset on the LEFT makes its
           box the painted machine itself, so a centred card is centred on the
           machine, at every fold, with no measurement round-trip. */
        .vend-attached .vend-stage {
          --vend-clear-l: calc((100% - var(--vend-cab)) / 2 + var(--vend-cab) * ${Re.left.toFixed(6)});
          --vend-clear-r: max(
            0px,
            calc((100% + var(--vend-cab)) / 2 - var(--vend-cab) * ${dr.toFixed(5)} + ${B1}px)
          );
        }
        /* One shadow under BOTH parts (the board's shared shadow). Same span
           arithmetic as the cabinet-only case, run over the PAIR's box: from
           the cabinet body's left edge to the console's right edge, with the
           same 11% bleed per side. The DEPTH does not change — the floor's
           painted perspective is fixed, so the pair's shadow is longer, never
           deeper (SHADOW_DEPTH is a fraction of the cabinet body width). */
        .vend-attached .vend-plateau {
          left: ${_r(hu.left)} !important;
          width: ${_r(hu.w)} !important;
        }
        /* The turntable arrows live OUTSIDE the pair: the left one keeps its
           inline gutter clamp on the cabinet side, the right one moves past
           the console. */
        .vend-attached .vend-arrow-next {
          right: auto !important;
          left: calc((100% - var(--vend-cab)) / 2 + var(--vend-cab) * ${(dr+ge.w).toFixed(5)} + ${Fa}px) !important;
        }
        /* R10 · autisk nit: MIRRORED AROUND THE PAIR. The ▶ was placed against
           the console's right edge (a measured ${Fa}px) while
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
            calc((100% - var(--vend-cab)) / 2 + var(--vend-cab) * ${Re.left.toFixed(6)} - ${Fa+Ja}px)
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
          left: calc((100% - var(--vend-cab)) / 2 + var(--vend-cab) * ${ge.bodyRight.toFixed(5)} - ${nu}px);
          width: calc(var(--vend-cab) * ${oa.toFixed(5)} + ${nu*2}px);
          top: calc(var(--vend-cab) * ${ge.top.toFixed(5)} - ${ru}px);
          height: calc(var(--vend-cab) * ${ge.h.toFixed(5)} + ${ru*2}px);
          background: ${N1};
        }
        .vend-console {
          position: absolute;
          z-index: 7;
          box-sizing: border-box;
          /* Geometry, all of it derived from the cabinet. THIS IS THE
             SKELETON: identical on all three machines, which is what the
             per-tier overlay diff proves (geometry delta 0). */
          left: calc((100% - var(--vend-cab)) / 2 + var(--vend-cab) * ${dr.toFixed(5)});
          top: calc(var(--vend-cab) * ${ge.top.toFixed(5)});
          width: calc(var(--vend-cab) * ${ge.w.toFixed(5)});
          height: calc(var(--vend-cab) * ${ge.h.toFixed(5)});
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
            inset 0 2px 0 ${td},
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
          background: rgba(${ad}, var(--vend-reveal-dim, 0));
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
        .vend-console-key > button { width: 100%; font-size: ${aw}px !important; padding: 0 3px !important; letter-spacing: 0.02em !important; }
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
        @media (orientation: landscape) and (max-height: ${O1}px) {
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
        .vend-console-totals { flex: 0 0 auto; display: flex; gap: ${q1}px; }
        .vend-console-tot { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
        /* R16 · item 3. Each column's flex-basis is the width its OWN worst
           case needs; the shared leftover is split evenly, so on a roomy
           console both wells still grow. Shrink is left at 1 rather than 0
           because a console narrower than the two bases (reachable only under
           the 600px fold, below every viewport in the gate set) must give the
           digits a smaller box, not push the plate open. */
        .vend-console-totals > .vend-console-tot:first-child {
          flex: 1 1 ${or(el,tl)}px;
        }
        .vend-console-totals > .vend-console-tot:last-child {
          flex: 1 1 ${or(qo,tl)}px;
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
        .vend-console-row > .vend-hwkey:last-child { flex: 0 0 44px; font-size: ${fu}px !important; }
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
          padding: max(${G1}px, env(safe-area-inset-top, 0px)) 12px 2px;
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
          animation: vendBadgePulse ${lw}ms ease-out 1 both;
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
          background: ${S0};
          box-shadow:
            inset 0 2px 0 ${td},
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
          min-height: ${Mn}px;
          min-width: ${Mn}px;
          padding: 0 10px;
          color: var(--sk-ink);
          border: 1.5px solid var(--sk-line);
          border-radius: 9px;
          background: ${nd};
          box-shadow: ${rd};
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
            ${rd};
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
          gap: ${jr}px;
          /* The guard, not the plan: keypadColumns already drops any key that
             cannot fit whole, so this should never fire. If a font fallback or
             a browser zoom ever puts the line 1px over, a key LEAVES the line
             instead of being cut through its glyph. */
          flex-wrap: wrap;
          row-gap: ${jr}px;
        }
        .vend-keypad-gap { flex: 0 0 ${uu}px; }
        .vend-key-row, .vend-key-col { flex: 1 1 ${Mn}px; }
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
          padding: 3px 10px max(${K1}px, env(safe-area-inset-bottom, 0px));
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
        @media ${F1} {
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
              ${od}px,
              calc((100dvh - ${w0}px) * ${ia.toFixed(6)}),
              calc((100vw - ${id}px) / ${Hr.toFixed(6)})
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
               - the width term reserves the third plate and its seam, which is
                 also exactly the condition wideFoldFor() tests: if this term
                 binds, the plate would be paid for out of the machine, so the
                 fold does not get a plate at all. */
          .vend-root.vend-wide {
            --vend-cab: min(
              clamp(${od}px, ${N0}dvh, ${_0}px),
              calc((100dvh - ${L0}px) * ${ia.toFixed(6)}),
              calc((100vw - ${P0}px) / ${Hr.toFixed(6)})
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
          @media (min-height: ${yt}px) {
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
             !important because the value it replaces is inline. */
          @media (min-height: ${yt}px) {
            .vend-attached .vend-arrow {
              top: calc(
                var(--vend-cab) * ${(ge.top+ge.h/2).toFixed(6)} - ${Ja/2}px
              ) !important;
            }
          }
          /* A4 - THE GROUP IS WHAT IS CENTRED. The stage's right margin has
             always been the pair-centring device (a centred flex item with a
             right margin shifts left by half of it). On a wide fold the object
             on screen is pair + seam + plate, so the reserve grows by exactly
             the plate and its seam and the CABINET stops being dead-centre
             alone - which is the composition option-2 draws. */
          .vend-wide .vend-stage {
            margin-right: calc(
              var(--vend-cab) * ${(oa+ge.w).toFixed(5)} + ${fi+pi}px
            );
          }
          /* A4 - THE THIRD PANEL ITSELF. An absolutely placed plate in the
             stage's own coordinate space - the same space the console uses, so
             the two cannot drift - flush to the pair's top and bottom edges
             and in the console's chassis material (CARD_FACE_BG, --sk-line,
             the lip, the seat and its two fasteners are all inherited from the
             base .vend-codepanel rule; only the GEOMETRY changes here).
             The rows are DECLARED, not discovered: legend, readout, keypad,
             hint. The readout and hint only mount in READY (the same phase rule
             the band under the pair always had), and a declared row means the
             keypad does not jump when they leave at the start of a vend. */
          .vend-root.vend-wide .vend-codepanel {
            position: absolute;
            z-index: 7;
            box-sizing: border-box;
            margin-top: 0;
            left: calc(
              (100% - var(--vend-cab)) / 2 +
              var(--vend-cab) * ${(dr+ge.w).toFixed(5)} + ${fi}px
            );
            top: calc(var(--vend-cab) * ${ge.top.toFixed(5)});
            width: ${pi}px;
            height: calc(var(--vend-cab) * ${ge.h.toFixed(5)});
            padding: 11px 10px 11px;
            display: grid;
            /* (correction) ONE TIGHT GROUP, TOP-ANCHORED: legend, readout,
               keypad, hint — rows still DECLARED so the keypad holds its place
               when the readout and hint unmount at the start of a vend, but no
               1fr row: the first pass parked the keypad on the plate's optical
               centre and the hint on its floor, which left ~300px of empty
               cream between them at 1920x1080. The plate itself stays flush to
               the pair's top and bottom edges; its content does not. */
            grid-template-rows: auto ${Mn}px auto ${rw}px;
            align-content: start;
            row-gap: 10px;
          }
          .vend-wide .vend-codepanel > .vend-codepanel-label {
            grid-row: 1;
            display: flex;
            flex-direction: column;
            align-items: center;
            text-align: center;
            line-height: 15px;
          }
          .vend-wide .vend-codepanel > .vend-codebar { grid-row: 2; }
          /* The keypad sits on the plate's optical centre and the two rows are
             AUTHORED: the separator that used to be 10px of air between D and 1
             becomes a full-width break, so shelves are one row and columns are
             the other. Every key keeps its own 44px box (no stretch), so the
             two rows read as one keypad rather than as two different controls. */
          .vend-wide .vend-codepanel > .vend-keypad {
            grid-row: 3;
            align-self: start;
            justify-content: center;
          }
          .vend-wide .vend-keypad .vend-keypad-gap { flex: 0 0 100%; height: 0; }
          .vend-wide .vend-keypad .vend-key-row,
          .vend-wide .vend-keypad .vend-key-col { flex: 0 0 ${Mn}px; }
          .vend-wide .vend-codepanel > .vend-codehint {
            grid-row: 4;
            align-self: start;
            margin: 0;
          }
          /* ...and the arrow goes OUTSIDE the group, past the plate, so the
             turntable control and the third panel cannot collide. */
          .vend-wide .vend-arrow-next {
            left: calc(
              (100% - var(--vend-cab)) / 2 +
              var(--vend-cab) * ${(dr+ge.w).toFixed(5)} +
              ${fi+pi+Fa}px
            ) !important;
          }
          /* C1 - AN EMPTY BAND DOES NOT KEEP A 100px BOX. With the readout and
             the hint hosted by the plate, the rail under the pair is a status
             band and nothing else, so its reserve is one chip row. Constant
             across every phase - the cabinet's size is derived from it, and a
             band that resized at the start of a vend would resize the machine.
             This is one half of the 190px A1 reclaims; the code panel's 98px
             is the other. */
          .vend-wide .vend-rail { height: ${A0}px !important; }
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
          @media (min-height: ${yt}px) {
            .vend-attached .vend-rail,
            .vend-attached:not(.vend-wide) .vend-codepanel {
              box-sizing: border-box;
              left: 0;
              width: calc(var(--vend-cab) * ${Hr.toFixed(6)});
              margin-left: calc(
                (100% - var(--vend-cab)) / 2 + var(--vend-cab) * ${Re.left.toFixed(6)}
              );
              margin-right: 0;
            }
          }
          /* B5 - ONE INSET, NOT TWO. The code bar was seated 11px inside its
             band (10 of padding + a 1px border) and the keypad 12px inside its
             plate (10 + a 2px ink line), so two stacked plates disagreed about
             their own left edge by a pixel. One const, read by both. */
          @media (min-height: ${yt}px) {
            .vend-attached .vend-rail {
              padding-left: ${pu-1}px !important;
              padding-right: ${pu-1}px !important;
            }
          }
          /* C5 + C6 - ONE KEY ATOM, ONE WELL. The CLEAR key was a 64x44 box
             carrying 12px type beside 44px keys carrying 14px, and the ENTER
             CODE well was a 29px readout floating inside a 44px bar. The well
             takes the bar's full height (it is the READOUT of the row it is
             in, not a label sitting on it) and every key face on the machine
             is one size - see KEY_FACE_PX. */
          @media (min-height: ${yt}px) {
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
            .vend-attached .vend-key-clear { font-size: ${fu}px; }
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
          @media (min-height: ${yt}px) {
            .vend-attached .vend-console {
              justify-content: flex-start;
              gap: 0;
              padding: 10px 10px 10px;
            }
            .vend-console-group {
              flex: 0 0 auto;
              min-width: 0;
              display: flex;
              flex-direction: column;
              gap: ${gu}px;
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
              min-height: ${gu}px;
              max-height: ${ow}px;
            }
            .vend-console-air.is-edge { min-height: 0; max-height: none; }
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
              padding: 13px 8px 8px;
              /* 8, not the 6 of the other groups: three labelled instruments
                 in one recess need a hair more air or a label reads as the
                 caption of the well ABOVE it. */
              gap: 8px;
              border: 1.5px solid var(--sk-line);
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
          /* The NON-WIDE FULL folds (1024x768, 940x800: a 126-140px console
             with no third plate) keep the r7/r8 short-fold trims — the grouped
             rhythm above is written for a plate that has surplus to spend, and
             these have none: with 6px groups the 1024x768 stack ran 25px into
             a scrollbar. Same thresholds as the trims they restate. */
          @media (min-height: ${yt}px) and (max-height: 880px) {
            .vend-attached:not(.vend-wide) .vend-console { padding: 8px 8px 8px; }
            .vend-attached:not(.vend-wide) .vend-console-group { gap: 3px; }
            .vend-attached:not(.vend-wide) .vend-console-air { min-height: 3px; }
          }
          @media (min-height: ${yt}px) and (max-height: 800px) {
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
          @media (min-height: ${yt}px) {
            .vend-attached .vend-console-balrow .vend-ledwell {
              /* border-box, because the well is CONTENT-box everywhere else on
                 the machine: a content-box flex-basis lands the painted edge
                 18px past the number it was given (8 of padding and 1.5 of rim
                 on each side), which is exactly the miss this item is about. */
              box-sizing: border-box;
              flex: 0 0 calc(100% - ${Ja+6}px);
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
            min-width: ${or(qo,tl)}px;
          }
          /* C4 - THE DISCLOSURE ROW JOINS THE RHYTHM. -2px turned the console's
             own 6px gap into 4 under the CTA - the one place on the plate where
             the vertical rhythm broke, and directly under its biggest control. */
          @media (min-height: ${yt}px) {
            .vend-console .vend-disclosure-slot-desk { margin-top: 0; }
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
        @media ${qs} {
          .vend-root {
            padding-top: 8px !important;
            padding-bottom: 8px !important;
            --vend-cab: min(
              ${I1.toFixed(3)}px,
              calc((100dvh - ${y0}px) * ${ia.toFixed(6)}),
              calc((100vw - ${id}px) / ${Hr.toFixed(6)})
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
             ${or(el,Aa)} +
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
            flex: 1 1 ${or(el,Aa)}px;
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
            background: rgba(${ad}, var(--vend-reveal-dim, 0));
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
            max-width: calc(var(--vend-cab) * ${Hr.toFixed(6)});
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
          .vend-console .vend-cta .vend-ledwell { font-size: 14px !important; }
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
           ${k0}px of inner width and the pair's proportions
           put that at a cabinet of ${E0.toFixed(1)}px, which this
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
          -webkit-mask-image: linear-gradient(90deg, transparent 0, #000 ${yu}px, #000 calc(100% - ${bu}px), transparent 100%);
          mask-image: linear-gradient(90deg, transparent 0, #000 ${yu}px, #000 calc(100% - ${bu}px), transparent 100%);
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
        .rip-lip-tear { animation: ripLip ${mi}ms cubic-bezier(0.3, 0.2, 0.4, 1) both; }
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
        .rip-body-shake { animation: ripBodyShake ${mi}ms ease-in-out both; }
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
        .rip-hold { animation: ripHold ${ld}ms cubic-bezier(0.4, 0, 0.5, 1) both; }
        @keyframes ripHold {
          0%   { transform: translateY(0) scale(1); }
          55%  { transform: translateY(3px) scale(0.978); }
          100% { transform: translateY(6px) scale(0.955); }
        }
        /* ...while a neutral ring closes in on it. */
        .rip-anticipate { animation: ripAnticipate ${ld}ms cubic-bezier(0.35, 0, 0.3, 1) both; }
        @keyframes ripAnticipate {
          0%   { transform: scale(1.55); opacity: 0; }
          25%  { opacity: 0.55; }
          100% { transform: scale(0.83); opacity: 1; }
        }
        /* Per-card micro hit-stop: the card lands oversized, HOLDS (the flat
           45-78% plateau is the stop), then settles. Fires for every paying
           card at exactly this size for exactly this long. */
        .rip-hit { animation: ripHit ${fw}ms cubic-bezier(0.3, 0.9, 0.35, 1) both; }
        @keyframes ripHit {
          0%   { transform: scale(1); }
          14%  { transform: scale(1.075); }
          45%  { transform: scale(1.075); }
          78%  { transform: scale(1.075); }
          100% { transform: scale(1); }
        }
        /* Dud deflate: the empty card puffs a hair, then sags and gives up. */
        .rip-deflate { animation: ripDeflate ${mw}ms cubic-bezier(0.35, 0, 0.4, 1) both; }
        @keyframes ripDeflate {
          0%   { transform: scale(1.02) translateY(0); opacity: 1; }
          22%  { transform: scale(1.02) translateY(0); opacity: 1; }
          64%  { transform: scale(0.935) translateY(6px); opacity: 0.82; }
          100% { transform: scale(0.965) translateY(3px); opacity: 0.9; }
        }
        /* Gold one-shot freeze-frame: the grid snaps up and HOLDS (the 12-72%
           plateau is the held frame), then releases. */
        .rip-freeze-hold { animation: ripFreezeHold ${Wi}ms cubic-bezier(0.2, 0.9, 0.3, 1) both; }
        @keyframes ripFreezeHold {
          0%   { transform: scale(1); }
          12%  { transform: scale(1.032); }
          72%  { transform: scale(1.032); }
          100% { transform: scale(1); }
        }
        .rip-goldfreeze { animation: ripGoldFreeze ${Wi}ms ease-out both; }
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
        .rip-seam { animation: ripSeam ${mi}ms ease-out both; }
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
      `}),c.jsxs("div",{className:"vend-shell",children:[ne&&_&&c.jsxs("div",{className:"vend-topstrip vend-topstrip-land",style:{"--vend-reveal-dim":String(Nt)},children:[c.jsx("span",{className:"vend-topstrip-mark",children:"AUTOMAT"}),c.jsxs("span",{className:"vend-tierbadge","aria-live":"polite",children:[ja[p],c.jsx("span",{className:"vend-badge-long",children:` · 1 IN ${mr[p]}`}),` · UP TO ${qt(Zt[p]).replace(".00x","x")}`]},p),c.jsx("span",{className:"vend-topstrip-cut",children:cs}),ds]}),ne&&_&&c.jsx("span",{"aria-hidden":!0,className:"vend-flexbreak"}),X&&c.jsxs("div",{className:"vend-topstrip",children:[c.jsx("span",{className:"vend-topstrip-mark",children:"AUTOMAT"}),c.jsx("span",{className:"vend-tierbadge","aria-live":"polite",children:`${ja[p].split(" · ")[0]} · UP TO ${qt(Zt[p]).replace(".00x","x")}`},p),c.jsxs("span",{className:"vend-topstrip-bal",children:[c.jsx("span",{className:"vend-topstrip-ballabel",children:"BALANCE"}),c.jsx(La,{className:"vend-topstrip-balval",size:15,coin:!0,children:ve(vt)})]}),c.jsx("span",{className:"vend-topstrip-cut",children:cs}),ds]}),c.jsxs("div",{style:{position:"relative",zIndex:1},className:"vend-stage",ref:s,children:[c.jsx("div",{"aria-hidden":!0,className:"vend-plateau-wrap",style:{position:"absolute",left:0,right:0,top:0,pointerEvents:"none"},children:c.jsx("div",{className:"vend-plateau-track",style:{width:"100%",maxWidth:520,margin:"0 auto",aspectRatio:"520 / 760",position:"relative"},children:c.jsx("div",{className:"vend-plateau",style:{position:"absolute",left:_r(cu.left),width:_r(cu.w),top:_r(tw),height:_r(C0),borderRadius:"50%",background:"radial-gradient(closest-side at 50% 50%, rgba(6,8,12,0.72) 0%, rgba(8,10,15,0.5) 46%, rgba(10,12,16,0) 100%)"}})})}),c.jsx("div",{className:"vend-turntable",ref:oe,style:{width:"100%",maxWidth:520,margin:"0 auto",aspectRatio:"520 / 760"},children:$r.map((v,L)=>{const z=(L-st)*m1,Z=v===p,J=h.dispensed;return c.jsx("div",{className:`vend-carousel-item${Z?"":" is-back"}`,style:{transform:`translateZ(${-lu}px) rotateY(${z}deg) translateZ(${lu}px) rotateY(${-z}deg)`},children:c.jsx(Ov,{phaseKind:Z?m:"ready",dispensed:Z?J:iw,packCount:Z?ss:0,reducedMotion:t,tier:v,backdrop:!Z,slotOrder:Z?$??(m==="ready"?ku(T,W):void 0):void 0,selectedSlots:Z&&B?T:void 0,onToggleSlot:Z&&B?be:void 0,slotSelectEnabled:Z&&B&&m==="ready",ledColor:b.cyan,marqueeHold:ie})},v)})}),c.jsx("button",{type:"button",onClick:()=>mn(-1),disabled:m==="vending","aria-label":"Previous machine",className:"vend-arrow vend-arrow-prev",style:{...bn,position:"absolute",left:ot,top:"44%",zIndex:2,borderRadius:24,fontSize:18,color:b.dim,background:"rgba(4,6,9,0.72)",opacity:`calc(var(--vend-open-ui, 1) * ${m==="vending"?.35:1})`},children:"◀"}),c.jsx("button",{type:"button",onClick:()=>mn(1),disabled:m==="vending","aria-label":"Next machine",className:"vend-arrow vend-arrow-next",style:{...bn,position:"absolute",right:ot,top:"44%",zIndex:2,borderRadius:24,fontSize:18,color:b.dim,background:"rgba(4,6,9,0.72)",opacity:`calc(var(--vend-open-ui, 1) * ${m==="vending"?.35:1})`},children:"▶"}),ne&&c.jsx("span",{"aria-hidden":!0,className:"vend-chassis-slab"}),ne&&c.jsxs("aside",{className:`vend-console${me?" is-compact":""}`,"aria-label":"Machine console",style:{"--vend-reveal-dim":String(Nt)},children:[c.jsx("span",{"aria-hidden":!0,className:"vend-screw is-tl"}),c.jsx("span",{"aria-hidden":!0,className:"vend-screw is-tr"}),c.jsx("span",{"aria-hidden":!0,className:"vend-screw is-bl"}),c.jsx("span",{"aria-hidden":!0,className:"vend-screw is-br"}),!_&&c.jsxs(c.Fragment,{children:[c.jsx("span",{"aria-hidden":!0,className:"vend-console-air is-edge"}),c.jsxs("div",{className:"vend-console-plate",children:[c.jsx("span",{className:"vend-console-brand",children:"SWOOBZ ORIGINALS"}),c.jsx("span",{className:"vend-console-mark",children:"AUTOMAT"})]}),c.jsx("span",{"aria-hidden":!0,className:"vend-console-air"})]}),c.jsxs("div",{className:"vend-console-bal",children:[c.jsx("span",{className:"vend-console-ballabel",children:"BALANCE"}),c.jsxs("span",{className:"vend-console-balrow",children:[c.jsx(La,{size:15,coin:!0,children:ve(vt)}),"USDC"]})]}),!_&&c.jsxs(c.Fragment,{children:[c.jsx("span",{"aria-hidden":!0,className:"vend-console-air"}),c.jsxs("div",{className:"vend-console-group",children:[c.jsx("div",{className:"vend-console-keys",children:$0}),c.jsx("div",{className:"vend-machine-caption",children:H0})]}),c.jsx("span",{"aria-hidden":!0,className:"vend-console-air"})]}),c.jsxs(vu,{wrap:!_,className:"vend-console-subplate",children:[!_&&c.jsx("span",{"aria-hidden":!0,className:"vend-screw is-tl"}),!_&&c.jsx("span",{"aria-hidden":!0,className:"vend-screw is-tr"}),c.jsxs("div",{className:"vend-console-block",children:[c.jsx("div",{className:"vend-console-label",children:"PACK PRICE · USDC"}),cc]}),c.jsxs("div",{className:"vend-console-block",children:[c.jsx("div",{className:"vend-console-label",children:_||me?c.jsx("span",{className:"vend-nb",children:`PACKS · MAX ${wn}`}):c.jsxs(c.Fragment,{children:[c.jsx("span",{className:"vend-nb",children:"PACKS THIS"})," ",c.jsx("span",{className:"vend-nb",children:`VEND · MAX ${wn} AT ONCE`})]})}),hc]}),c.jsxs("div",{className:"vend-console-totals",children:[c.jsxs("div",{className:"vend-console-tot",children:[c.jsx("span",{children:"TOTAL"}),c.jsx(La,{size:12,children:ve(e.totalCostLamports)})]}),c.jsxs("div",{className:"vend-console-tot",children:[c.jsx("span",{children:"MAX WIN"}),c.jsx(La,{size:12,children:ve(e.maxWinLamports)})]})]})]}),!_&&c.jsx("span",{"aria-hidden":!0,className:"vend-console-air"}),c.jsxs(vu,{wrap:!_,children:[ic,c.jsx("div",{className:"vend-disclosure-slot vend-disclosure-slot-desk",children:sc?c.jsx("span",{children:lc}):""})]}),!_&&c.jsx("span",{"aria-hidden":!0,className:"vend-console-air"}),!_&&c.jsxs("div",{className:"vend-console-group is-foot",children:[c.jsxs("div",{className:"vend-console-row",children:[cs,ds]}),Vt.length>0&&c.jsx("div",{className:"vend-console-history",children:Vt.slice(0,8).map((v,L)=>c.jsxs("div",{style:{fontFamily:b.mono,fontSize:11,fontWeight:700,lineHeight:"13px",textAlign:"center",padding:"3px 6px",borderRadius:7,border:`1.5px solid ${v.goldCount>0?b.gold:b.inkLine}`,background:`linear-gradient(180deg, #090b0e 0%, ${b.well} 100%)`,boxShadow:"inset 0 2px 4px rgba(0,0,0,0.75), 0 1px 0 rgba(255,255,255,0.5)",letterSpacing:"0.04em",color:v.goldCount>0?b.gold:v.won?b.amber:b.dim,textShadow:v.won||v.goldCount>0?`0 0 6px ${b.amberGlow}`:"none"},children:[ve(v.totalPayoutLamports),c.jsxs("div",{className:"vend-history-mult",style:{fontSize:11,lineHeight:"13px",fontWeight:600},children:[qt(v.aggregateBps),v.goldCount>0?` · ${v.goldCount}G`:""]})]},L))}),c.jsxs("div",{className:"vend-console-legal vend-balance",children:[c.jsx("span",{className:"vend-nb",children:"RTP 96.50% · PROVABLY FAIR"}),c.jsx("span",{className:"vend-sep-vh",children:" · "}),c.jsx("span",{className:"vend-nb",children:"PLAY SAFE · SET LIMITS"})]})]}),!_&&c.jsx("span",{"aria-hidden":!0,className:"vend-console-air is-edge"}),c.jsx("span",{"aria-hidden":!0,className:"vend-doodle"})]}),c.jsxs("div",{className:`vend-rail${D0?" is-collapsed":""}`,"aria-live":"polite",style:{minHeight:56,display:"flex",flexWrap:"wrap",gap:8,alignItems:"center",justifyContent:"center",marginTop:10,position:"relative",zIndex:2,background:ls?"rgba(6, 8, 12, 0.86)":"transparent",border:`1px solid ${ls?"rgba(13, 15, 21, 0.85)":"transparent"}`,borderRadius:12,padding:"6px 10px"},children:[m!=="settled"&&ar.length>0&&c.jsx("div",{className:"vend-chipstrip",ref:is,children:oc.map((v,L)=>c.jsx(sd,{pack:v,delayMs:t?0:L===oc.length-1?sw:0,hidden:E&&!t},v.packIndex))}),m==="ready"&&B&&!ae&&c.jsxs(c.Fragment,{children:[c.jsxs("div",{className:"vend-codebar",children:[uc,pc,fc]}),mc]}),_&&m!=="vending"&&c.jsxs("div",{className:"vend-raillegal vend-balance",ref:Ae,children:[c.jsx("span",{className:"vend-nb",children:"RTP 96.50% · PROVABLY FAIR"}),c.jsx("span",{className:"vend-sep-vh",children:" · "}),c.jsx("span",{className:"vend-nb",children:"PLAY SAFE · SET LIMITS"})]}),m==="vending"&&c.jsxs("div",{className:"vend-railstatus",children:[c.jsxs("span",{className:"vend-railstatus-count vend-nb",children:["VENDING ",h.dispensed.length,"/",ss]}),E&&!t?null:c.jsx("span",{className:"vend-railstatus-tray vend-nb",children:` · TRAY ${ve(h.trayLamports)}`}),h.committedSeedHashHex&&c.jsxs("span",{className:"vend-seedline",children:[c.jsx("span",{className:"vend-nb",children:"SEED COMMITTED · "}),c.jsxs("span",{className:"vend-seedhash",children:[h.committedSeedHashHex.slice(0,16),"…"]}),c.jsx("span",{className:"vend-nb vend-seedtail",children:" · REVEALED ON THE RECEIPT"})]})]})]}),!X&&B&&c.jsxs("div",{className:`vend-codepanel${ae?" is-plate":""}`,ref:qe,children:[c.jsx("span",{"aria-hidden":!0,className:"vend-screw is-tl"}),c.jsx("span",{"aria-hidden":!0,className:"vend-screw is-tr"}),c.jsx("span",{className:"vend-codepanel-label",children:ae?c.jsxs(c.Fragment,{children:[c.jsx("span",{className:"vend-nb",children:"SLOT CODE · OPTIONAL"}),c.jsx("span",{className:"vend-sep-vh",children:" · "}),c.jsx("span",{className:"vend-nb",children:"SHELF THEN COLUMN"})]}):"SLOT CODE · OPTIONAL · SHELF THEN COLUMN"}),ae&&m==="ready"&&c.jsxs("div",{className:"vend-codebar",children:[uc,pc,fc]}),F0,ae&&m==="ready"&&mc]}),h.phase.kind==="settled"&&E&&!t&&!C&&h.phase.outcome.packs.length>0&&c.jsx(Rw,{outcome:h.phase.outcome,tier:p,onFinish:()=>j(!0)}),h.phase.kind==="settled"&&(!E||t||C)&&c.jsx(Aw,{outcome:h.phase.outcome,onCollect:e.acknowledgeSettlement})]}),X?c.jsxs("div",{className:"vend-controls vend-controls-portrait",style:{display:"flex",flexDirection:"column",gap:5,position:"relative",zIndex:3},children:[c.jsx("div",{className:"vend-disclosure-slot",children:sc?lc:""}),ic,c.jsxs("div",{className:"vend-portrait-row",children:[c.jsxs("div",{className:"vend-stepper-cluster",children:[c.jsx("span",{className:"vend-stepper-label",children:"PACK PRICE · USDC"}),cc]}),c.jsxs("div",{className:"vend-stepper-cluster",children:[c.jsxs("span",{className:"vend-stepper-label",children:["PACKS · MAX ",wn]}),hc]})]})]}):null,X&&c.jsxs("div",{className:"vend-moneystrip",ref:We,children:[c.jsxs("div",{className:"vend-money-line vend-balance",children:["TOTAL ",c.jsx("b",{children:ve(e.totalCostLamports)})," · MAX WIN"," ",c.jsx("b",{className:"vend-money-max",children:ve(e.maxWinLamports)})]}),c.jsx("div",{className:"vend-money-legal vend-balance",children:"RTP 96.50% · PROVABLY FAIR · PLAY SAFE · SET LIMITS"})]})]}),n&&c.jsx("div",{role:"dialog","aria-modal":"true","aria-label":"How it works",onClick:()=>r(!1),style:{position:"fixed",inset:0,zIndex:30,display:"flex",alignItems:"center",justifyContent:"center",background:"rgba(3, 5, 8, 0.7)",backdropFilter:"blur(4px)",WebkitBackdropFilter:"blur(4px)",padding:16},children:c.jsx("div",{onClick:v=>v.stopPropagation(),style:{width:"min(480px, 100%)"},children:c.jsxs(O0,{className:"vend-card-help",style:{maxHeight:"86dvh",display:"flex",flexDirection:"column"},children:[c.jsxs("div",{className:"vend-help-head",style:{display:"flex",justifyContent:"space-between",alignItems:"center",flex:"0 0 auto"},children:[c.jsx(cw,{children:"HOW IT WORKS"}),c.jsx("button",{type:"button",onClick:()=>r(!1),"aria-label":"Close",style:{...bn,borderRadius:22,color:"var(--sk-ink)",marginRight:5,display:"inline-flex",alignItems:"center",justifyContent:"center"},children:c.jsx("svg",{"aria-hidden":!0,width:"13",height:"13",viewBox:"0 0 13 13",fill:"none",children:c.jsx("path",{d:"M2 2l9 9M11 2l-9 9",stroke:"currentColor",strokeWidth:"2.2",strokeLinecap:"round"})})})]}),c.jsx("div",{className:`vend-help-scroll${o?"":" is-static"}${l?" is-scrolled":""}`,ref:a,onScroll:v=>d(v.currentTarget.scrollTop>0),children:c.jsxs("div",{style:{fontSize:13,color:"var(--sk-ink-soft)",lineHeight:1.65},children:[c.jsx("div",{style:{color:"var(--sk-ink)",fontWeight:700,marginBottom:4},children:"The machines"}),c.jsxs("div",{style:{marginBottom:12},children:[_||X?"Three machines stand on the turntable. Switch with the arrows or the arrow keys:":"Three machines stand on the turntable. Switch with the arrows, the arrow keys or the buttons:",ac.map(v=>c.jsxs("div",{style:{display:"flex",alignItems:"center",gap:8,marginTop:6},children:[c.jsx("span",{"aria-hidden":!0,style:{width:8,height:8,borderRadius:4,background:Lt[v].led,boxShadow:`0 0 6px ${Lt[v].led}`,flexShrink:0}}),c.jsxs("span",{style:{fontFamily:b.mono,fontSize:12},children:[ja[v]," · 1 IN ",mr[v]," VENDS GOLD · UP TO"," ",qt(Zt[v]).replace(".00x","x")]})]},v))]}),c.jsx("div",{style:{color:"var(--sk-ink)",fontWeight:700,marginBottom:4},children:"Buying packs"}),c.jsxs("div",{style:{marginBottom:12},children:["Pick a pack price and how many packs to vend (1 to ",wn,", all in one buy). Every pack holds one multiplier of its own price. TOTAL is what you pay; MAX WIN is the ceiling if every pack hit the top."]}),c.jsx("div",{style:{color:"var(--sk-ink)",fontWeight:700,marginBottom:4},children:"The reveal"}),c.jsx("div",{style:{marginBottom:12},children:"With CUTSCENE on, your packs rip open as cards: tap to fast-forward, tap again to continue, or press SKIP for the result. While the machine is still vending, the big button becomes SKIP and shows all packs at once. Gold cards are the rare big multipliers."}),c.jsx("div",{style:{color:"var(--sk-ink)",fontWeight:700,marginBottom:4},children:"Slot codes"}),B?c.jsx("div",{style:{marginBottom:12},children:"You can point at the shelves you want your packs pulled from. Punch a code like A1, or tap the glass. It is a preference, nothing more: pick where your packs come from, your odds are the same either way. Every pack is decided the moment you press VEND, from the committed seed and the pack's position in your order, and no slot is luckier than another. Pick fewer slots than packs and the machine fills the rest itself."}):c.jsx("div",{style:{marginBottom:12},children:"Slot codes are available on larger screens. They never change your odds."}),c.jsx("div",{style:{color:"var(--sk-ink)",fontWeight:700,marginBottom:4},children:"Fairness"}),c.jsx("div",{style:{marginBottom:12},children:'Every machine pays 96.50 of every 100 staked over the long run. Outcomes are locked the moment you press VEND: the seed hash is shown during the vend, and the receipt reveals the seed and re-checks every pack on your own screen (the "ROUND VERIFIED" line).'})]})}),c.jsx("div",{className:"vend-help-foot",children:"PLAY SAFE · SET LIMITS BEFORE YOU PLAY"})]})})}),c.jsx("span",{"aria-live":"polite",style:{position:"absolute",width:1,height:1,overflow:"hidden",clip:"rect(0 0 0 0)"},children:m==="vending"?`Vending pack ${h.dispensed.length} of ${ss}`:se?"Opening your packs.":lt?`Tray served. Total ${ve(lt.totalPayoutLamports)} USDC.`:""}),c.jsx("span",{style:{display:"none"},"data-vend-step-ms":r0})]})}const I0=document.getElementById("root");if(!I0)throw new Error("#root not found");Xf(I0).render(c.jsx(k.StrictMode,{children:c.jsx(Lw,{})}));
