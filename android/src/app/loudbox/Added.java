package app.loudbox;

import java.util.ArrayList;
import java.util.List;

/** The songs you added yourself; they play before the rest of the list. First comes "Play next", the newest in front. A song you queue goes right behind those, ahead of whatever was
 *  queued during earlier songs; what you queue while one song plays keeps the order you picked it in. */
final class Added extends ArrayList<String> {
  private int nexts, fresh;   // how many at the front are "Play next", and how many behind those were queued during this song
  void next(String k) { super.add(0, k); nexts++; }
  void queue(String k) { super.add(nexts + fresh, k); fresh++; }
  /** takes one out, wherever it stands */
  String out(int i) { String k = super.remove(i); if (i < nexts) nexts--; else if (i < nexts + fresh) fresh--; return k; }
  /** another song plays now */
  void song() { fresh = 0; }
  int nexts() { return nexts; }
  void back(List<String> l, int n) { clear(); addAll(l); nexts = Math.max(0, Math.min(n, size())); fresh = 0; }
}
