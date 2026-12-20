const Chitietphieunhap = require('../models/chitietphieunhap.model');

const ChitietphieunhapController = {

  getAll: (req, res) => {
    Chitietphieunhap.getAll((err, result) => {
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

module.exports = ChitietphieunhapController;
