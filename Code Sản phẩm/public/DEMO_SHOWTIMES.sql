-- Chỉ chạy trên CSDL demo (không ghi đè đơn cũ). Tạo suất mới nếu chưa có suất tương lai.
USE cinema_booking;
INSERT INTO showtimes (movie_id,room_id,start_time,end_time,format,status)
SELECT m.id,r.id,TIMESTAMP(CURDATE()+INTERVAL 1 DAY,'19:00:00'),
 DATE_ADD(TIMESTAMP(CURDATE()+INTERVAL 1 DAY,'19:00:00'),INTERVAL m.duration_minutes MINUTE),'2D','Mở bán'
FROM movies m JOIN rooms r ON r.id=(SELECT MIN(id) FROM rooms)
WHERE m.id=(SELECT MIN(id) FROM movies WHERE status='Đang chiếu')
AND NOT EXISTS(SELECT 1 FROM showtimes WHERE start_time>NOW() AND status='Mở bán')
AND NOT EXISTS(SELECT 1 FROM showtimes s WHERE s.room_id=r.id AND s.status='Mở bán' AND s.start_time<DATE_ADD(TIMESTAMP(CURDATE()+INTERVAL 1 DAY,'19:00:00'),INTERVAL m.duration_minutes MINUTE) AND s.end_time>TIMESTAMP(CURDATE()+INTERVAL 1 DAY,'19:00:00'));
