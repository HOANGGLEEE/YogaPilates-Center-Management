-- Chạy một lần cho dữ liệu cũ: tạo hóa đơn cho các thanh toán gói tập đã SUCCESS nhưng chưa có hóa đơn.
-- Thanh toán mới tự tạo hóa đơn khi xác nhận (models/thanhtoan.model.js, controllers/shop-checkout.controller.js),
-- nên GET /thanhtoan không còn ghi dữ liệu. Câu lệnh an toàn khi chạy lại (INSERT IGNORE + LEFT JOIN).
INSERT IGNORE INTO hoadon (ThanhToanID, NhanVienID, TongTien, TrangThai)
SELECT tt.ThanhToanID, tt.NhanVienID, tt.SoTien, 'ACTIVE'
FROM thanhtoan tt
LEFT JOIN hoadon hd ON hd.ThanhToanID = tt.ThanhToanID
WHERE tt.TrangThai = 'SUCCESS' AND tt.DangKyID IS NOT NULL AND hd.HoaDonID IS NULL;
