"""
resolve_urls.py
_urls_in.json → _urls_out.json
Google News 리다이렉트 URL을 실제 기사 URL로 해제
"""
import json, time, sys

try:
    from googlenewsdecoder import gnewsdecoder
except ImportError:
    sys.stderr.write('[resolve_urls] googlenewsdecoder 없음 — pip install googlenewsdecoder\n')
    sys.exit(1)

in_path  = sys.argv[1] if len(sys.argv) > 1 else '_urls_in.json'
out_path = sys.argv[2] if len(sys.argv) > 2 else '_urls_out.json'

with open(in_path, encoding='utf-8') as f:
    urls = json.load(f)

results = []
for i, url in enumerate(urls):
    try:
        r = gnewsdecoder(url, interval=0.3)
        decoded = r.get('decoded_url', url)
        results.append(decoded)
        print(f'[{i}] OK → {decoded[:80]}', flush=True)
    except Exception as e:
        results.append(url)
        print(f'[{i}] 실패(원본유지): {e}', flush=True)
    time.sleep(0.3)

with open(out_path, 'w', encoding='utf-8') as f:
    json.dump(results, f, ensure_ascii=False)

print(f'done {len(results)}건', flush=True)
