UPDATE records
SET body = json_set(body, '$.source', 'https://chuavn.top/chua/' || json_extract(body, '$.temple'))
WHERE kind = 'photos'
  AND json_extract(body, '$.temple') IN (
    'binh-lam-ha-giang', 'dong-thuyen-hue', 'long-an-sa-dec', 'muc-dong', 'thanh-tien-phu-yen'
  )
  AND json_extract(body, '$.source') = 'https://chuavn.top/' || json_extract(body, '$.temple');

UPDATE records
SET body = json_set(body, '$.source', 'https://dsvh.gov.vn')
WHERE kind IN ('temples', 'posts') AND json_extract(body, '$.source') = 'http://dsvh.gov.vn';
