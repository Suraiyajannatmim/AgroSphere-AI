"""Run after migrations, once per minute or via a scheduled --once job."""
import argparse
import time
from .rain_alerts import run_once


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--once', action='store_true')
    args = parser.parse_args()
    while True:
        try:
            run_once()
        except Exception as exc:
            if args.once:
                raise
            print('Rain sweep failed', type(exc).__name__, flush=True)
        if args.once:
            break
        time.sleep(60)


if __name__ == '__main__':
    main()
