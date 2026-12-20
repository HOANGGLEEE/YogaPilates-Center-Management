const Nhanvien = require('../models/nhanvien.model');

const NhanvienController = {

  getAll: (req, res) => {
    Nhanvien.getAll((err, result) => {
      if (err) {
        return res.status(500).json({
          message: 'Lỗi khi lấy dữ liệu',
          error: err
        });
      }
      res.json(result);
    });
  }

};

module.exports = NhanvienController;
