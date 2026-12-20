const db = require("../common/db");

const Chitietphieunhap = {};

Chitietphieunhap.getAll = (callback) => {
  const sqlString = "SELECT * FROM `chitietphieunhap`";
  db.query(sqlString, (err, result) => {
    if (err) {
      return callback(err);
    }
    callback(null, result);
  });
};

module.exports = Chitietphieunhap;
