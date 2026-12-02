import unittest
from unittest.mock import patch

from flask import Flask

from routes import theaters as theaters_module


class NormalizeTheaterLocationTests(unittest.TestCase):
    def normalize(self, theater):
        # Test documents carry no _id, so the function's database
        # write-back of the repaired location never runs.
        return theaters_module.normalize_theater_location(dict(theater))

    def test_structured_amc_location_becomes_city_string(self):
        result = self.normalize({
            "name": "AMC River East 21",
            "location": {
                "address": "322 E Illinois St",
                "city": "Chicago",
                "state": "IL",
                "postalCode": "60611",
                "lat": 41.89,
                "lon": -87.62,
            },
        })
        self.assertEqual(result["location"], "Chicago")

    def test_structured_location_with_city_only(self):
        result = self.normalize({"name": "AMC Solo", "location": {"city": "Austin"}})
        self.assertEqual(result["location"], "Austin")

    def test_empty_structured_location_becomes_empty_string(self):
        result = self.normalize({"name": "AMC Nowhere", "location": {}})
        self.assertEqual(result["location"], "")

    def test_string_location_still_normalizes(self):
        result = self.normalize({"name": "AMC Test", "location": "Chicago, IL"})
        self.assertEqual(result["location"], "Chicago")

    def test_missing_location_becomes_empty_string(self):
        result = self.normalize({"name": "AMC Test"})
        self.assertEqual(result["location"], "")


class _FakeTheaters:
    def __init__(self, docs):
        self._docs = docs

    def find(self, _query):
        return [dict(doc) for doc in self._docs]

    def update_one(self, *args, **kwargs):
        pass


class _FakeUsers:
    def aggregate(self, _pipeline):
        return []


class _FakeDB:
    def __init__(self, docs):
        self.theaters = _FakeTheaters(docs)
        self.users = _FakeUsers()


class ListTheatersTests(unittest.TestCase):
    def test_list_survives_structured_amc_locations(self):
        docs = [
            {"_id": "t1", "name": "GQT Wabash", "location": "West Lafayette"},
            {
                "_id": "t2",
                "name": "AMC River East 21",
                "location": {
                    "address": "322 E Illinois St",
                    "city": "Chicago",
                    "state": "IL",
                    "lat": 41.89,
                    "lon": -87.62,
                },
            },
            {"_id": "t3", "name": "AMC Nowhere", "location": {}},
        ]
        app = Flask(__name__)
        with patch.object(theaters_module, "db", _FakeDB(docs)):
            with app.test_request_context():
                response = theaters_module.list_theaters()
        self.assertEqual(response.status_code, 200)
        theaters = response.get_json()["theaters"]
        self.assertEqual(
            [t["location"] for t in theaters],
            ["West Lafayette", "Chicago", ""],
        )


if __name__ == "__main__":
    unittest.main()
