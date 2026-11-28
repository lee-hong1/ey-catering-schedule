"""Apply reviewed effective-date records after importing historical source snapshots."""
import copy
import json
from pathlib import Path


def apply(data):
    records = json.loads((Path(__file__).resolve().parents[1] / 'data/reviewed-rules.json').read_text())
    for code, record in records['flights'].items():
        data['sources'][record['source']] = record['evidence']
        for row in data['rows']:
            own = row['flt'] if row['airline'] == 'OZ' else row['ke']
            anchor = row['workAnchor']
            if not anchor.startswith(('OZ', 'KE')):
                anchor = 'KE' + anchor.split('(')[0].zfill(3)
            rules = [dict(source=record['source'], note=record['note'], **r) for r in record['rules']]
            if own == code:
                row['operatingRules'] = copy.deepcopy(rules)
                if record.get('numberRules'):
                    row['numberRules'] = copy.deepcopy(record['numberRules'])
            if anchor == code:
                row['workRules'] = copy.deepcopy(rules)
                row['weekdayEvidenceConflict'] = False
                row['alternativeObservations'] = []
                row['weekdayStatus'] = 'reviewed'
    # Remove exact duplicates from the old source import, without merging meal tasks.
    for row in data['rows']:
        for key in ['workRules', 'operatingRules']:
            row[key] = list({json.dumps(r, sort_keys=True): r for r in row[key]}.values())
    data['updatedAt'] = records['reviewedAt']
    data['reviewRevision'] = records['revision']
    return data


if __name__ == '__main__':
    path = Path(__file__).resolve().parents[1] / 'data/schedule.json'
    path.write_text(json.dumps(apply(json.loads(path.read_text())), ensure_ascii=False, indent=2))
