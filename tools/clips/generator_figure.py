"""三相同步发电机 · 卡片版：极简演示。起转、单步两个阶段、连续运行、推转速、关外壳看磁极、换到 B 相、1/200 收尾。约 27 秒。"""


def build(r, Script, c):
    d = r["drive"]
    thumb = lambda v: (d["x"] + 9 + (d["w"] - 18) * v / 100, d["y"] + d["h"] / 2)
    st = r["stage"]
    ox, oy = st["w"] * 0.5, st["h"] * 0.52

    s = Script(start=(st["w"] * 0.78, st["h"] * 0.74))
    s.wait(2.8)
    s.move(c(r["next"]), 1.0).wait(0.15).click()                     # 进入第二个阶段
    s.wait(1.5).click()                                              # 第三个阶段
    s.wait(1.5).move(c(r["play"]), 0.6).wait(0.1).click()            # 连续运行
    s.wait(1.0).move(thumb(40), 0.9).wait(0.2).drag(thumb(80), 1.6)  # 推转速
    s.wait(1.6)
    s.move((ox + 50, oy + 30), 1.0).wait(0.12).drag((ox - 70, oy + 6), 1.7)
    s.wait(0.8).drag((ox + 52, oy + 31), 1.7)
    s.wait(0.5).move(c(r["toggles"]["casing"]), 1.0).wait(0.1).click()   # 关外壳看磁极与绕组
    s.wait(1.6).click()                                                  # 开回来
    s.wait(0.8).move(c(r["focus"][1]), 0.9).wait(0.1).click()            # 跟踪 B 相
    s.wait(1.3).move(c(r["speeds"][0]), 0.9).wait(0.1).click()           # 1/200
    s.wait(0.4).move((st["w"] * 0.8, st["h"] * 0.3), 1.1)
    s.wait(2.0)
    return s
