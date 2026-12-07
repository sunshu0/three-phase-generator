"""三相同步发电机 · 图纸版：单步走完四个阶段，推到工频，转视角，关外壳，拖周期条，换相，切空载，1/200 收尾。约 41 秒。"""


def build(r, Script, c):
    d = r["drive"]
    thumb = lambda v: (d["x"] + 9 + (d["w"] - 18) * v / 100, d["y"] + d["h"] / 2)
    ch = r["chart"]
    chart_at = lambda deg, row: (ch["x"] + 52 + (ch["w"] - 58) * deg / 360,
                                 ch["y"] + 4 + (ch["h"] - 20) / 3 * (row + 0.5))
    st = r["stage"]
    ox, oy = st["w"] * 0.46, st["h"] * 0.52          # 模型中心附近，留出拖动余量

    s = Script(start=(st["w"] * 0.70, st["h"] * 0.80))
    s.wait(2.8)                                       # 开场：让镜头停稳
    s.move(c(r["next"]), 1.1).wait(0.15).click()      # 单步：正向爬升 -> 正向回落
    s.wait(1.55).click()                               # -> 反向爬升
    s.wait(1.55).click()                               # -> 反向回落
    s.wait(1.55).move(c(r["play"]), 0.6).wait(0.1).click()          # 连续运行
    s.wait(1.0).move(thumb(40), 1.0).wait(0.2).drag(thumb(84), 1.8)  # 原动机推到约 3000 转/分
    s.wait(1.4)
    s.move((ox + 60, oy + 40), 1.0).wait(0.15).drag((ox - 110, oy + 10), 1.5)   # 转出视角
    s.wait(0.6).drag((ox + 62, oy + 41), 1.5)                                    # 再转回来
    s.wait(0.6).move(c(r["toggles"]["casing"]), 1.1).wait(0.1).click()           # 关掉定子外壳
    s.wait(1.2).click()                                                          # 再开回来
    s.wait(1.0).move(chart_at(120, 0), 1.1).wait(0.15).drag(chart_at(305, 0), 2.0)  # 拖周期条
    s.wait(0.8).move(c(r["focus"][1]), 1.0).wait(0.1).click()                    # 跟踪 B 相
    s.wait(1.0).move(c(r["focus"][2]), 0.8).wait(0.1).click()                    # 跟踪 C 相
    s.wait(1.0).move(c(r["actions"][0]), 1.0).wait(0.1).click()                  # 切空载
    s.wait(1.0).click()                                                          # 回到带载
    s.wait(0.9).move(c(r["speeds"][0]), 1.0).wait(0.1).click()                   # 1/200 慢放
    s.wait(0.4).move((st["w"] * 0.72, st["h"] * 0.78), 1.2)
    s.wait(2.2)
    return s
