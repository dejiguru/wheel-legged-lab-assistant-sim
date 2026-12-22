"""Makes make.html: the 3D simulation page with the film script in place of its live loop.
Order: narrate.py, build.py, server.py, then open http://localhost:8765/make.html and run render() in its console."""
import pathlib
HERE = pathlib.Path(__file__).resolve().parent
t = (HERE.parents[1] / "docs" / "robot_3d_sim.html").read_text(encoding="utf-8")
assert t.count("<script>") >= 2 and t.count("</body>") == 1
t = t.replace("<script>", "<script>window.requestAnimationFrame = () => 0;</script><script>", 1).replace("</body>", '<script src="video.js"></script></body>')
k = "small ? 0 : .2"; assert t.count(k) == 1; t = t.replace(k, "0")          # robot in the middle, there is no side panel
k = "at = [camX, camY, 190 +"; assert t.count(k) == 1; t = t.replace(k, "at = [camX, camY, 140 +")          # room for captions
(HERE / "make.html").write_text(t, encoding="utf-8"); print("make.html", len(t) // 1000, "kB")
