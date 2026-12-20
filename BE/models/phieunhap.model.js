const db = require("../common/db");

const Phieunhap = {};

Phieunhap.getAll = (callback) => {
  const sqlString = "SELECT * FROM `phieunhap`";
  db.query(sqlString, (err, result) => {
    if (err) {
      return callback(err);
    }
    callback(null, result);
  });
};

module.exports = Phieunhap;
