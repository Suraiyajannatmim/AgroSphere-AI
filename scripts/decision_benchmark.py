"""From the repo root, run python scripts/decision_benchmark.py with API test dependencies."""
import json
import math
import os
from pathlib import Path
import sys
from time import perf_counter
from unittest.mock import patch

# Always use the test bootstrap with a new temporary database, even on a developer host.
os.environ.pop("AGROSPHERE_TEST_DATABASE_URL", None)
os.environ.pop("TEST_DATABASE_URL", None)
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "apps/api"))
from tests import conftest
from tests.test_platform import TestClient, app
from tests.test_decision_quality import EN, BN, send
from app import farmer_chat as chat


CASES = (
    ("net-en", "en", EN, ("Buyer A", "৳3900", "৳3700", "৳200", "140 kg")),
    ("net-bn", "bn", BN, ("ক্রেতা এ", "৳৩৯০০", "৳৩৭০০", "৳২০০", "১৪০ কেজি")),
    ("tie", "en", EN.replace("100 kg", "140 kg"), ("same amount", "৳5500")),
    ("higher-load", "en", EN.replace("100 kg", "150 kg"), ("Buyer B", "৳50 more")),
    ("missing-bill", "en", EN.replace("and costs me 800 BDT in transport", ""), ("buyer B", "?")),
    ("correction", "en", EN.replace("800 BDT", "500 BDT"), ("Buyer B", "৳100 more")),
    ("loss-en", "en", EN.replace("100 kg of tomatoes", "100 kg harvested, both lose 10%"), ("90 kg", "৳250 more")),
    ("loss-bn", "bn", BN.replace("টমেটো।", "টমেটো। দুই ক্ষেত্রেই ১০% ক্ষতি।"), ("৯০ কেজি", "৳২৫০")),
    ("rain-en", "en", "How should I prepare for rain?", ("simulated", "114 mm", "48 hours")),
    ("rain-bn", "bn", "বৃষ্টির আগে কী প্রস্তুতি নেব?", ("নমুনা", "১১৪ মিমি", "৪৮ ঘণ্টা")),
    ("tasks-en", "en", "Brief me on my open tasks", ("Compare selling options", "simulated", "114 mm")),
    ("tasks-bn", "bn", "আজকের কাজ", ("বিক্রির বিকল্পগুলো তুলনা করুন", "নমুনা", "১১৪ মিমি")),
)


def run():
    times = []
    failures = []
    with (TestClient(app) as client,
          patch.object(chat, 'groq_json', side_effect=AssertionError("unexpected provider request")),
          patch.object(chat, 'collect_sources', side_effect=AssertionError("unexpected retrieval"))):
        for trial in range(4):
            demo = client.post('/api/v1/auth/demo', json={}).raise_for_status().json()
            client.headers['Authorization'] = 'Bearer ' + demo['token']
            plot = demo['plot_id']
            client.get(f'/api/v1/weather/plots/{plot}/forecast?mode=DEMO').raise_for_status()
            for name, lang, question, expected in CASES:
                start = perf_counter()
                response = send(client, question, locale=lang, plot_id=plot)
                times.append((perf_counter() - start) * 1000)
                reply = response.raise_for_status().json()['messages'][-1]
                correct = all(item in reply['text'] for item in expected)
                if name == "missing-bill":
                    correct &= "leaves you" not in reply['text']
                if not (correct and reply['mode'] == 'tool' and reply['sources'] and reply['actions']):
                    failures.append([trial + 1, name])
    times.sort()
    print(json.dumps(dict(synthetic=True, distinct_cases=len(CASES), requests=len(times),
                          passed=len(times)-len(failures), failures=failures,
                          **{f'p{p}_ms':round(times[math.ceil(len(times)*p/100)-1], 2) for p in (50, 95)})))
    return int(bool(failures))


if __name__ == '__main__':
    sys.exit(run())
