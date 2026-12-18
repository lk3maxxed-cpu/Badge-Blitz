// Railway terminates HTTPS before forwarding requests to the Node server.
// Allow only the exact public editor host in addition to same-origin actions.
export default {
  allowedActionOrigins: ["badge-blitz-production.up.railway.app"],
};
