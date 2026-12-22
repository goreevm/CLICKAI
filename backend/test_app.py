import unittest
from app import validate_lead, SERVICES


class LeadValidationTests(unittest.TestCase):
    def valid_payload(self):
        return {
            "name": "Тестовый пользователь",
            "contact": "test@example.invalid",
            "service": "Анализ рынка",
            "message": "Синтетический тест",
            "consent": True,
        }

    def test_accepts_synthetic_valid_payload(self):
        result = validate_lead(self.valid_payload())
        self.assertEqual(result[0], "Тестовый пользователь")
        self.assertEqual(result[2], "Анализ рынка")

    def test_requires_explicit_consent(self):
        payload = self.valid_payload()
        payload["consent"] = False
        with self.assertRaisesRegex(ValueError, "согласие"):
            validate_lead(payload)

    def test_rejects_unknown_service(self):
        payload = self.valid_payload()
        payload["service"] = "Неизвестная услуга"
        with self.assertRaisesRegex(ValueError, "услугу"):
            validate_lead(payload)

    def test_rejects_empty_name(self):
        payload = self.valid_payload()
        payload["name"] = "   "
        with self.assertRaisesRegex(ValueError, "имя"):
            validate_lead(payload)

    def test_rejects_oversized_message(self):
        payload = self.valid_payload()
        payload["message"] = "x" * 3001
        with self.assertRaisesRegex(ValueError, "3000"):
            validate_lead(payload)


if __name__ == "__main__":
    unittest.main()
