const db = require("../common/db");

const Kho = {};

Kho.getAll = (callback) => {
  const sqlString = "SELECT * FROM `kho`";
  db.query(sqlString, (err, result) => {
    if (err) {
      return callback(err);
    }
    callback(null, result);
  });
};

module.exports = Kho;
