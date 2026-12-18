(function(){var c={create:0,revoke:0,live:{}};var oc=URL.createObjectURL.bind(URL),orv=URL.revokeObjectURL.bind(URL);
URL.createObjectURL=function(b){var u=oc(b);c.create++;c.live[u]=1;return u};
URL.revokeObjectURL=function(u){c.revoke++;delete c.live[u];return orv(u)};window.__urls=c;})();
