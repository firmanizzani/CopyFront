const app = require("./app");
const port = Number(process.env.PORT || 3061);
const host = process.env.HOST || "127.0.0.1";

app.listen(port, host, () =>
  console.log(`CopyFront Express http://${host}:${port}`),
);
