const Phieunhap = require('../models/phieunhap.model');

const PhieunhapController = {

  getAll: (req, res) => {
    Phieunhap.getAll((err, result) => {
      if (err) {
        return res.status(500).json({
          message: 'Lỗi khi lấy dữ liệu',
          error: err
        });
      }
      res.json(result);
    });
  },

};

module.exports = PhieunhapController;
