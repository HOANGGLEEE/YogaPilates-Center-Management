const db = require("../common/db");

const Nhanvien = {};

Nhanvien.getAll = (callback) => {
  const sqlString = "SELECT * FROM `nhanvien`";
  db.query(sqlString, (err, result) => {
    if (err) {
      return callback(err);
    }
    callback(null, result);
  });
};

module.exports = Nhanvien;
