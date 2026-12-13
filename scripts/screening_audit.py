"""Run the actual local screening pipeline on a local manifest and a potato stress archive."""
import argparse
from collections import Counter, defaultdict
import csv
import hashlib
import io
import json
import os
from pathlib import Path
import sys
from zipfile import ZipFile

os.environ['PYTHON_DOTENV_DISABLED'] = '1'
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'apps/api'))
from app.doctor_models import DoctorRegistry, PLANT_LABELS
from app.doctor_photos import decode_photo


def manifest_rows(path):
    with ZipFile(path) as archive:
        rows = csv.DictReader(io.StringIO(archive.read('data/manifest.csv').decode('utf-8-sig')))
        for row in rows:
            if row['split'] != 'test' or row['plant_part'] != 'leaf':
                continue
            name = 'data/' + row['path']
            data = archive.read(name)
            if hashlib.sha256(data).hexdigest() != row['sha256']:
                raise ValueError('Manifest hash mismatch')
            label = (row['crop'] + '___' + row['label']).lower()
            if label not in {s.lower() for s in PLANT_LABELS}:
                raise ValueError('Unsupported reference label')
            yield 'manifest_test', row['crop'], label, data


def stress_rows(path):
    # Folder names are weak labels. Augmentations can be correlated.
    labels = {'healthy':'potato___healthy', 'fungal late blight':'potato___late_blight'}
    with ZipFile(path) as outer:
        nested, = [f for f in outer.infolist() if f.filename.lower().endswith('.zip')]
        if nested.file_size > 200_000_000:
            raise ValueError('Unexpected archive size')
        with ZipFile(io.BytesIO(outer.read(nested))) as archive:
            counts = Counter()
            for name in sorted(archive.namelist()):
                if not name.lower().endswith(('.jpg','.jpeg','.png')):
                    continue
                folder = Path(name).parent.name.lower()
                counts[folder] += 1
                if counts[folder] > 50:
                    continue
                label = labels.get(folder)
                yield ('potato_supported' if label else 'potato_unsupported'), 'potato', label, archive.read(name)


def evaluate(registry, rows):
    totals = defaultdict(Counter)
    bins = defaultdict(lambda: defaultdict(Counter))
    version = None
    for group, crop, label, data in rows:
        prediction = registry.infer(decode_photo(data), crop)
        version = prediction['model']['version']
        decision = prediction['classification']
        stats = totals[group]
        stats['images'] += 1
        if decision['abstained']:
            stats['abstentions'] += 1
            stats['reason_' + decision['rejection_reason']] += 1
            continue
        actual = decision['top_label'].lower()
        stats['named'] += 1
        if actual.endswith('___healthy') and label != actual:
            stats['false_healthy'] += 1
        if label:
            correct = int(actual == label)
            stats['correct_named'] += correct
            score = float(decision['score'])
            bucket = bins[group][min(int(score*10), 9)]
            bucket.update(count=1, correct=correct, total_score=score)
    if not totals:
        raise ValueError('No evaluation images')
    output = {}
    for group, stats in totals.items():
        result = dict(stats, coverage=round(stats['named']/stats['images'],4))
        if bins[group]:
            result['accuracy_among_named'] = round(stats['correct_named']/stats['named'],4)
            result['named_ece_10_bins'] = round(sum(abs(b['total_score']-b['correct']) for b in bins[group].values())/stats['named'],4)
        output[group] = result
    return {'model':version, 'research_only':True, 'groups':output}


if __name__ == '__main__':
    import itertools
    import torch
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('model_dir', type=Path)
    parser.add_argument('manifest_zip', type=Path)
    parser.add_argument('--stress-zip', type=Path)
    args = parser.parse_args()
    torch.set_num_threads(2)
    images = itertools.chain(manifest_rows(args.manifest_zip), stress_rows(args.stress_zip) if args.stress_zip else ())
    print(json.dumps(evaluate(DoctorRegistry(args.model_dir.resolve()), images), indent=2))
