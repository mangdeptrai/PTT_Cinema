"""Run without MySQL/Flask; tests real notification function using a fake DB and SMTP."""
import sys, os, unittest
from unittest.mock import patch, MagicMock
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from ticket_email import deliver_notification
class NotificationTests(unittest.TestCase):
    def setUp(self):
        self.db=MagicMock(); self.cur=self.db.cursor.return_value.__enter__.return_value
    @patch.dict(os.environ,{},clear=True)
    def test_unconfigured_is_failure(self):
        self.assertFalse(deliver_notification(lambda:self.db,1,'a@example.test','Đăng ký','Hi'))
        self.assertEqual(self.cur.execute.call_args.args[1][3],'Thất bại')
        self.db.commit.assert_called_once()
    @patch.dict(os.environ,{'SMTP_HOST':'localhost','SMTP_FROM':'sender@example.test'},clear=True)
    @patch('ticket_email.smtplib.SMTP')
    def test_success_logged(self,smtp):
        self.assertTrue(deliver_notification(lambda:self.db,1,'a@example.test','Đăng ký','Hi'))
        self.assertEqual(self.cur.execute.call_args.args[1][3],'Đã gửi')
    @patch.dict(os.environ,{'SMTP_HOST':'localhost','SMTP_FROM':'sender@example.test'},clear=True)
    @patch('ticket_email.smtplib.SMTP',side_effect=OSError('offline'))
    def test_failure_retries_three(self,smtp):
        self.assertFalse(deliver_notification(lambda:self.db,1,'a@example.test','Vé điện tử','Hi'))
        self.assertEqual(smtp.call_count,3)
        self.assertEqual(self.cur.execute.call_args.args[1][3],'Thất bại')
if __name__=='__main__': unittest.main(verbosity=2)
