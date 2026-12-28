"""Retarget Quaternius' Universal Animation Library (CC0) clips onto the Rocketbox Biped rig.

Input : UAL1_Standard_RM.glb / UAL2_Standard_RM.glb (Unreal-Godot exports, root motion baked) from
        https://quaternius.itch.io/universal-animation-library (+ -2), CC0 1.0.
Output: assets/people/anims_ual_m.json and anims_ual_f.json in the same clip format as anims_m.json
        (three.js-style tracks "Bone.quaternion" / "Bip01.position", 30 fps), merged by Person._library().

Method (world-space delta retarget):
  * both skeletons' rest poses are evaluated in model space; the source is turned to face the target's
    forward (+Z) if needed;
  * per mapped bone, the target's rest orientation is first re-aimed so its bone direction matches the
    source rest bone direction (A-pose vs T-pose arms, different spine bends): R_align = shortest arc;
  * every frame: D = G_src(t) * G_src_rest^-1 (world rotation delta), G_tgt(t) = D * R_align * G_tgt_rest;
    local = G_parent(t)^-1 * G_tgt(t) walking down the target hierarchy (unmapped bones keep their rest);
  * hips: the source pelvis offset from its rest position, scaled by the hip-height ratio, drives Bip01's
    position (the game strips linear travel and reads the stride speed from it).
Run from games/silent-oath-godot/: python3 tools/retarget_ual.py <dir with UAL1_Standard_RM.glb, UAL2_...>
"""
import json
import os
import sys

import numpy as np

from gltf_util import Glb, compose, mat_to_quat, orthonormal, quat_to_mat, rot_between

FPS = 30.0

MAP = {
    "pelvis": "Bip01_Pelvis", "spine_01": "Bip01_Spine", "spine_02": "Bip01_Spine1", "spine_03": "Bip01_Spine2",
    "neck_01": "Bip01_Neck", "Head": "Bip01_Head",
}
for s, S in (("l", "L"), ("r", "R")):
    MAP.update({
        "clavicle_" + s: "Bip01_%s_Clavicle" % S, "upperarm_" + s: "Bip01_%s_UpperArm" % S,
        "lowerarm_" + s: "Bip01_%s_Forearm" % S, "hand_" + s: "Bip01_%s_Hand" % S,
        "thigh_" + s: "Bip01_%s_Thigh" % S, "calf_" + s: "Bip01_%s_Calf" % S, "foot_" + s: "Bip01_%s_Foot" % S,
        "ball_" + s: "Bip01_%s_Toe0" % S,
    })
    for fi, fn in enumerate(["thumb", "index", "middle", "ring", "pinky"]):
        for k in range(3):
            MAP["%s_0%d_%s" % (fn, k + 1, s)] = "Bip01_%s_Finger%d%s" % (S, fi, "" if k == 0 else str(k))

# the child each bone points at (source name) for the rest-direction alignment
AIM = {"pelvis": "spine_01", "spine_01": "spine_02", "spine_02": "spine_03", "spine_03": "neck_01", "neck_01": "Head"}
for s in "lr":
    AIM.update({"clavicle_" + s: "upperarm_" + s, "upperarm_" + s: "lowerarm_" + s, "lowerarm_" + s: "hand_" + s,
                "hand_" + s: "middle_01_" + s, "thigh_" + s: "calf_" + s, "calf_" + s: "foot_" + s, "foot_" + s: "ball_" + s})
    for fn in ["thumb", "index", "middle", "ring", "pinky"]:
        AIM["%s_01_%s" % (fn, s)] = "%s_02_%s" % (fn, s)
        AIM["%s_02_%s" % (fn, s)] = "%s_03_%s" % (fn, s)

# UAL clip -> game clip key (loops are flagged by the game from its own list)
CLIPS = {
    "UAL1": {
        "Idle_Loop": "Idle2", "Walk_Loop": "Walk2", "Walk_Formal_Loop": "WalkFormal", "Jog_Fwd_Loop": "Jog",
        "Sprint_Loop": "Sprint2", "Idle_Talking_Loop": "Talk2",
        "Pistol_Idle_Loop": "PistolIdle", "Pistol_Aim_Neutral": "PistolAim", "Pistol_Aim_Up": "PistolAimUp",
        "Pistol_Aim_Down": "PistolAimDown", "Pistol_Shoot": "PistolShoot", "Pistol_Reload": "PistolReload",
        "Punch_Jab": "PunchJab", "Punch_Cross": "PunchCross", "Hit_Chest": "HitChest", "Hit_Head": "HitHead",
        "Death01": "Death", "Crouch_Idle_Loop": "CrouchIdle", "Crouch_Fwd_Loop": "CrouchWalk",
        "Sitting_Idle_Loop": "SitIdle", "Sitting_Talking_Loop": "SitTalk", "Sitting_Enter": "SitDown",
        "Sitting_Exit": "StandUp", "Driving_Loop": "Drive", "Interact": "Interact", "PickUp_Table": "PickUp",
        "Jump_Start": "JumpStart", "Jump_Loop": "JumpLoop", "Jump_Land": "JumpLand", "Roll": "Roll",
        "Push_Loop": "Push",
    },
    "UAL2": {
        "Hit_Knockback": "HitKnock", "Melee_Hook": "PunchHook", "LayToIdle": "GetUp", "Idle_FoldArms_Loop": "FoldArms",
        "Idle_No_Loop": "ShakeHead", "Yes": "Nod", "Idle_TalkingPhone_Loop": "Phone", "Walk_Carry_Loop": "WalkCarry",
        "OverhandThrow": "Throw", "ClimbUp_1m": "ClimbUp",
    },
}


class Rig:
    def __init__(self, g, names):
        self.g = g
        self.idx = {n: g.by_name[n] for n in names if n in g.by_name}

    def rest_world(self, name):
        return self.g.world(self.g.by_name[name])


def sample(times, vals, t, quat):
    if t <= times[0]:
        return vals[0]
    if t >= times[-1]:
        return vals[-1]
    k = int(np.searchsorted(times, t) - 1)
    u = (t - times[k]) / max(1e-9, times[k + 1] - times[k])
    a, b = vals[k], vals[k + 1]
    if quat:
        if np.dot(a, b) < 0:
            b = -b
        q = a * (1 - u) + b * u
        return q / np.linalg.norm(q)
    return a * (1 - u) + b * u


def anim_tracks(g, anim):
    tr = {}
    for ch in anim["channels"]:
        smp = anim["samplers"][ch["sampler"]]
        times = g.acc(smp["input"]).reshape(-1)
        vals = g.acc(smp["output"])
        tr[(ch["target"]["node"], ch["target"]["path"])] = (times, vals)
    return tr


def src_world_at(g, tracks, t, cache_order):
    """World matrices of every source node at time t (nodes in parent-first order)."""
    W = {}
    for i in cache_order:
        tt, q, s = g.trs(i)
        if (i, "translation") in tracks:
            tt = sample(*tracks[(i, "translation")], t, False)
        if (i, "rotation") in tracks:
            q = sample(*tracks[(i, "rotation")], t, True)
        if (i, "scale") in tracks:
            s = sample(*tracks[(i, "scale")], t, False)
        m = compose(tt, q, s)
        p = g.parent.get(i)
        W[i] = (W[p] @ m) if p is not None else m
    return W


def topo(g):
    order, seen = [], set()

    def visit(i):
        if i in seen:
            return
        p = g.parent.get(i)
        if p is not None:
            visit(p)
        seen.add(i)
        order.append(i)
    for i in range(len(g.nodes)):
        visit(i)
    return order


def retarget(src_path, tgt_path, clipmap):
    S = Glb(src_path)
    T = Glb(tgt_path)
    s_order = topo(S)
    t_order = topo(T)
    # rest worlds
    SW0 = src_world_at(S, {}, 0.0, s_order)
    TW0 = {i: T.world(i) for i in range(len(T.nodes))}
    # facing: source foot->ball direction vs target foot->toe
    sf = SW0[S.by_name["ball_l"]][:3, 3] - SW0[S.by_name["foot_l"]][:3, 3]
    tf = TW0[T.by_name["Bip01_L_Toe0"]][:3, 3] - TW0[T.by_name["Bip01_L_Foot"]][:3, 3]
    Y = np.eye(3) if (sf[2] > 0) == (tf[2] > 0) else np.diag([-1.0, 1.0, -1.0])

    def srot(W, n):
        return Y @ orthonormal(W[S.by_name[n]][:3, :3])

    def spos(W, n):
        return Y @ W[S.by_name[n]][:3, 3]

    align = {}
    for sn, tn in MAP.items():
        if sn not in S.by_name or tn not in T.by_name:
            continue
        R = np.eye(3)
        if sn in AIM and AIM[sn] in S.by_name and MAP.get(AIM[sn]) in T.by_name:
            ds = spos(SW0, AIM[sn]) - spos(SW0, sn)
            dt = TW0[T.by_name[MAP[AIM[sn]]]][:3, 3] - TW0[T.by_name[tn]][:3, 3]
            if np.linalg.norm(ds) > 1e-5 and np.linalg.norm(dt) > 1e-5:
                R = rot_between(dt, ds)
        align[tn] = (sn, R, srot(SW0, sn), orthonormal(TW0[T.by_name[tn]][:3, :3]))
    bip = T.by_name["Bip01"]
    bip_parent_w = TW0[T.parent[bip]]
    tp0 = TW0[bip][:3, 3]
    sp0 = spos(SW0, "pelvis")
    k_h = tp0[1] / max(1e-6, sp0[1])
    # which target nodes to emit: Bip01 + every node under it that is a mapped bone or on the path
    under = [i for i in t_order if i == bip or bip in T.chain(i)]
    out = []
    for anim in S.j["animations"]:
        key = clipmap.get(anim["name"])
        if not key:
            continue
        tracks = anim_tracks(S, anim)
        dur = max(float(v[0][-1]) for v in tracks.values())
        n = max(2, int(round(dur * FPS)) + 1)
        times = [min(dur, k / FPS) for k in range(n)]
        qs = {T.nodes[i]["name"]: [] for i in under}
        pos = []
        for t in times:
            W = src_world_at(S, tracks, t, s_order)
            G = {}
            for i in under:
                name = T.nodes[i]["name"]
                p = T.parent[i]
                pg = G[p] if p in G else orthonormal(TW0[p][:3, :3])
                if name in align:
                    sn, R, s0, t0 = align[name]
                    D = srot(W, sn) @ s0.T
                    G[i] = D @ R @ t0
                else:
                    G[i] = pg @ quat_to_mat(T.trs(i)[1])
                loc = pg.T @ G[i]
                q = mat_to_quat(orthonormal(loc))
                prev = qs[name][-1] if qs[name] else None
                if prev is not None and np.dot(prev, q) < 0:
                    q = -q
                qs[name].append(q)
            wp = tp0 + k_h * (spos(W, "pelvis") - sp0)
            lp = np.linalg.inv(bip_parent_w) @ np.array([wp[0], wp[1], wp[2], 1.0])
            pos.append(lp[:3])
        tr = [{"n": "Bip01.position", "t": [round(x, 4) for x in times], "v": [round(float(c), 3) for p in pos for c in p]}]
        for i in under:
            name = T.nodes[i]["name"]
            if name != "Bip01" and name not in align:
                continue
            tr.append({"n": name + ".quaternion", "t": [round(x, 4) for x in times], "v": [round(float(c), 5) for q in qs[name] for c in q]})
        out.append({"key": key, "d": round(dur, 4), "tracks": tr, "src": "UAL " + anim["name"]})
        print(key, round(dur, 2), "s", len(tr), "tracks")
    return out


def main():
    src_dir = sys.argv[1]
    for sx, av in (("m", "Business_Male_01"), ("f", "Business_Female_01")):
        clips = []
        for lib, fn in (("UAL1", "UAL1_Standard_RM.glb"), ("UAL2", "UAL2_Standard_RM.glb")):
            p = os.path.join(src_dir, fn)
            if os.path.exists(p):
                clips += retarget(p, "assets/people/%s/%s.glb" % (av, av), CLIPS[lib])
        # static boxing guard: the first frame of the jab, held
        for c in list(clips):
            if c["key"] == "PunchJab":
                g = {"key": "Guard", "d": 1.0, "src": "UAL Punch_Jab frame 0 (held)", "tracks": []}
                for tr in c["tracks"]:
                    w = 3 if tr["n"].endswith("position") else 4
                    g["tracks"].append({"n": tr["n"], "t": [0.0, 1.0], "v": tr["v"][:w] * 2})
                clips.append(g)
        json.dump(clips, open("assets/people/anims_ual_%s.json" % sx, "w"), separators=(",", ":"))
        print(sx, len(clips), "clips")


if __name__ == "__main__":
    main()
