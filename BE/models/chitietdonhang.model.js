const db = require("../common/db");

const Chitietdonhang = {};

Chitietdonhang.getAll = (callback) => {
  const sqlString = "SELECT * FROM `chitietdonhang`";
  db.query(sqlString, (err, result) => {
    if (err) {
      return callback(err);
    }
    callback(null, result);
  });
};

module.exports = Chitietdonhang;
