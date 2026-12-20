-- Run once to store trainer identity and professional certificate details.
ALTER TABLE pt
  ADD COLUMN CCCD CHAR(12) NULL AFTER Email,
  ADD COLUMN ChungChiNganhNghe VARCHAR(1000) NULL AFTER CCCD;
