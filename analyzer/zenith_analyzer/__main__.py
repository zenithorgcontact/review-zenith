"""Ligne de commande.

  python -m zenith_analyzer split <lien ou fichier>
  python -m zenith_analyzer analyze <lien> --start 754 --end 2290 --out resultats/game1
  python -m zenith_analyzer run <lien> --out resultats/        (découpe + analyse toutes les games)
  python -m zenith_analyzer calibrate <lien> --at 1500 --out calibration.png
  python -m zenith_analyzer worker                             (serveur relié à Supabase)
"""
import argparse
import json
import os
import sys

from .pipeline import analyze_game, load_config, split
from .video import resolve


def fmt(t):
    t = int(t)
    return f"{t // 3600}:{t % 3600 // 60:02d}:{t % 60:02d}"


def main(argv=None):
    p = argparse.ArgumentParser(prog="zenith_analyzer")
    p.add_argument("--config")
    sub = p.add_subparsers(dest="cmd", required=True)

    s = sub.add_parser("split"); s.add_argument("source")
    a = sub.add_parser("analyze"); a.add_argument("source")
    a.add_argument("--start", type=float, required=True); a.add_argument("--end", type=float, required=True)
    a.add_argument("--out", default="resultats"); a.add_argument("--map"); a.add_argument("--title", default="")
    a.add_argument("--maps-dir")
    r = sub.add_parser("run"); r.add_argument("source"); r.add_argument("--out", default="resultats"); r.add_argument("--maps-dir")
    c = sub.add_parser("calibrate"); c.add_argument("source"); c.add_argument("--at", type=float, default=600); c.add_argument("--out", default="calibration.png")
    sub.add_parser("worker")

    args = p.parse_args(argv)
    cfg = load_config(args.config)
    bar = lambda pct: print(f"\r  {pct:3d} %", end="", file=sys.stderr, flush=True)

    if args.cmd == "split":
        res = split(args.source, cfg, bar)
        print(file=sys.stderr)
        for g in res["games"]:
            print(f"Game {g['index']}: {fmt(g['start'])} -> {fmt(g['end'])}  top {g['placement'] or '?'}", file=sys.stderr)
        print(json.dumps(res, ensure_ascii=False, indent=1))
    elif args.cmd == "analyze":
        res = analyze_game(args.source, args.start, args.end, cfg, args.out, {"title": args.title}, args.map, args.maps_dir, bar)
        print(file=sys.stderr)
        summary(res)
    elif args.cmd == "run":
        src = resolve(args.source)
        games = split(args.source, cfg, bar)["games"]
        print(f"\n{len(games)} game(s) trouvée(s)", file=sys.stderr)
        for g in games:
            print(f"Game {g['index']} ({fmt(g['start'])} -> {fmt(g['end'])})", file=sys.stderr)
            res = analyze_game(args.source, g["start"], g["end"], cfg, os.path.join(args.out, f"game{g['index']}"),
                               {"title": f"Game {g['index']}", "placement": g["placement"]}, None, args.maps_dir, bar, src)
            print(file=sys.stderr)
            summary(res)
    elif args.cmd == "calibrate":
        from .calibrate import calibrate
        print(calibrate(args.source, args.at, cfg, args.out))
    elif args.cmd == "worker":
        from .worker import run
        run(cfg)


def summary(res):
    tr = res["track"]
    print(f"  {len(res['moments'])} moment(s) à trancher, carte : {tr['map'] if tr else 'non reconnue'}, "
          f"{len(tr['points']) if tr else 0} positions, atterrissage : {tr and tr['landing']}, affiche : {res['poster']}",
          file=sys.stderr)


if __name__ == "__main__":
    main()
