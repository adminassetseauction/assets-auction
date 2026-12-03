// Dev only. Some networks (for example Jio's DNS) refuse to resolve Neon hosts. When the normal lookup fails,
// ask Google DNS instead. Use: set NODE_OPTIONS=--require ./scripts/dns-fallback.cjs, then npm run dev.
const dns = require("node:dns");
const lookup = dns.lookup;
const google = new dns.Resolver();
google.setServers(["8.8.8.8", "1.1.1.1"]);

dns.lookup = function (host, opts, cb) {
  if (typeof opts === "function") { cb = opts; opts = {}; }
  lookup.call(dns, host, opts, (err, address, family) => {
    if (!err) return cb(null, address, family);
    google.resolve4(host, (e2, addrs) => {
      if (e2 || !addrs.length) return cb(err);
      if (opts && opts.all) return cb(null, addrs.map((a) => ({ address: a, family: 4 })));
      cb(null, addrs[0], 4);
    });
  });
};
