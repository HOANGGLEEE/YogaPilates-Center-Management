const Chitietdonhang = require('../models/chitietdonhang.model');

const ChitietdonhangController = {

  getAll: (req, res) => {
    Chitietdonhang.getAll((err, result) => {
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

module.exports = ChitietdonhangController;
