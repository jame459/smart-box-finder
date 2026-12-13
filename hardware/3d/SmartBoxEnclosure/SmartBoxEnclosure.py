# Smart Box Finder — ສະຄຣິບ Fusion 360 ສ້າງກ່ອງຄວບຄຸມ + ຝາປິດ (v2, 11 ທ.ວ. 2026)
# ວິທີໃຊ້: ເປີດ Design ໃໝ່ (ໄຟລ໌ເປົ່າ) → Utilities → Scripts and Add-Ins → SmartBoxEnclosure → Run
# ສົ່ງອອກ: ຄລິກຂວາ component ເທິງສຸດໃນ Browser → Save As Mesh → Format: 3MF, Unit: Millimeter
#
# ແນວຄິດ: SSN32 ສຽບເທິງ female header ເທິງ perfboard 5×7 cm (70×50 mm)
#   - perfboard ວາງເທິງຂາຕັ້ງ 4 ມຸມ, ຫົວ USB ຂອງ SSN32 ຫັນໄປຝາ -X
#   - SSN32 ບັດກຣີເລື່ອນຈາກກາງແຜ່ນໄປທາງ +Y 2 ຮູ (5.08 mm) ແລະ ປາຍ USB ສະເໝີຂອບແຜ່ນດ້ານ -X
#   - ປຸ່ມກົດ + buzzer ຢູ່ແຖບຂ້າງ (ບໍ່ທັບ SSN32) ຫ້າມວາງຊິ້ນສ່ວນສູງໃຕ້ແຖບນັ້ນ
#   - ຝາ +X ມີຮ່ອງສາຍ IR 6 ເສັ້ນ + LED strip, ໃຕ້ພື້ນມີຫູ 2 ຂ້າງສຳລັບສະກູ M3 ຍຶດກັບ rack
# ຂະໜາດ SSN32 ປະມານຈາກຮູບ (~71 × 23 mm) ຍັງບໍ່ໄດ້ວັດແທ້
#
# ແກນ: X = ຄວາມຍາວ, Y = ຄວາມກວ້າງ, Z = ຄວາມສູງ (ໜ່ວຍ mm)
# ຝາປິດພິມແບບຂອບ (lip) ຫັນຂຶ້ນ ເວລາໃຊ້ໃຫ້ພິກລົງ (ພິກຕາມແກນ X)

import adsk.core
import adsk.fusion
import traceback

# ===================== ພາຣາມິເຕີ (mm) =====================
# ກ່ອງ
IN_L = 80.0        # ຄວາມຍາວພາຍໃນ (X)
IN_W = 60.0        # ຄວາມກວ້າງພາຍໃນ (Y)
IN_H = 40.0        # ຄວາມສູງພາຍໃນ (Z) — 40 ເພື່ອໃຫ້ຕົວປຸ່ມກົດບໍ່ຊົນແຜ່ນ
WALL = 2.0         # ຄວາມໜາຝາຂ້າງ
FLOOR = 2.0        # ຄວາມໜາພື້ນ

# perfboard 5×7 cm
PB_L = 70.0        # ຄວາມຍາວ (X)
PB_W = 50.0        # ຄວາມກວ້າງ (Y)
PB_T = 1.6         # ຄວາມໜາ
PB_GAP = 3.0       # ໄລຍະຈາກຝາ -X ຫາຂອບແຜ່ນ
PB_HOLE_INSET = 2.5  # ຈາກຂອບແຜ່ນຫາຈຸດກາງຮູມຸມ (ຖ້າຮູບໍ່ກົງ ໃຫ້ວາງເທິງຂາແລ້ວຕິດກາວ)
STANDOFF_H = 6.0   # ຄວາມສູງຂາຕັ້ງ (ເຜື່ອຂາບັດກຣີໃຕ້ແຜ່ນ)
STANDOFF_D = 6.0
PILOT_D = 1.8      # ຮູນຳສະກູ M2 ແບບເກືອກເອງ

# SSN32 ເທິງ female header
HEADER_H = 8.5     # ຄວາມສູງ female header
SSN_T = 1.6        # ຄວາມໜາ PCB SSN32
USB_ABOVE = 1.5    # ຈຸດກາງ USB ສູງກວ່າໜ້າ PCB SSN32
SSN_W = 23.0       # ຄວາມກວ້າງ SSN32 (ປະມານ)
SSN_Y_SHIFT = 5.08 # ເລື່ອນ SSN32 ຈາກກາງໄປທາງ +Y (2 ຮູ) ໃຫ້ແຖບປຸ່ມກວ້າງພໍ

# ຊ່ອງ USB (ຝາ -X) — ເຜື່ອໃຫຍ່ ເພາະຄວາມສູງແທ້ຍັງບໍ່ໄດ້ວັດ ແລະ ຫົວສາຍຕ້ອງລອດເຂົ້າໄດ້
USB_W = 14.0
USB_H = 12.0

# ຮ່ອງເອົາສາຍອອກ (ຝາ +X ຈາກຂອບເທິງລົງມາ)
CABLE_W = 20.0
CABLE_H = 16.0     # ຂອບຝາປິດບັງເທິງ ~4 mm → ຊ່ອງໃຊ້ໄດ້ຈິງ ~12 mm

# ຫູຍຶດ rack (ຢູ່ລະດັບພື້ນ ອອກໄປທາງ ±Y)
EAR_OUT = 12.0     # ຍື່ນອອກຈາກຝາ
EAR_LEN = 20.0     # ຄວາມຍາວຕາມ X
EAR_T = 3.0        # ຄວາມໜາ
EAR_HOLE_D = 3.4   # ຮູສະກູ M3

# ຝາປິດ
LID_T = 2.0        # ຄວາມໜາແຜ່ນຝາ
LIP_H = 4.0        # ຄວາມສູງຂອບທີ່ສຽບລົງໃນກ່ອງ
LIP_T = 1.6        # ຄວາມໜາຂອບ
LIP_CLEAR = 0.3    # ໄລຍະຫ່າງໃຫ້ສຽບໄດ້ (ແໜ້ນໄປ = ເພີ່ມ, ຫຼົມ = ຫຼຸດ)
BTN_D = 16.4       # ຮູປຸ່ມກົດ 16 mm
BTN_NUT_D = 24.0   # ບາກຂອບຝາອ້ອມປຸ່ມ ໃຫ້ນັອດໃຕ້ຝາໃສ່ໄດ້
SIDE_Y = 14.0      # ຈຸດກາງແຖບປຸ່ມ/buzzer ຈາກຂອບນອກ -Y ຂອງກ່ອງ
BTN_X = 25.0       # ຕຳແໜ່ງປຸ່ມຕາມ X (ຈາກຂອບນອກ -X)
BUZ_HOLE_D = 2.0   # ຮູສຽງ buzzer (buzzer ກົມ Ø12)
BUZ_PITCH = 3.5
BUZ_GRID = 3       # 3x3 ຮູ
BUZ_X = 60.0       # ຕຳແໜ່ງ buzzer ຕາມ X
LID_GAP = 10.0     # ໄລຍະຫ່າງລະຫວ່າງກ່ອງກັບຝາເທິງໂຕະພິມ
# ==========================================================

E = 1.0  # ສ່ວນເກີນໃຫ້ຕັດທະລຸໄດ້ແທ້

OL = IN_L + 2 * WALL
OW = IN_W + 2 * WALL
OH = FLOOR + IN_H

SSN_YC = OW / 2 + SSN_Y_SHIFT  # ກາງ SSN32 / ກາງຊ່ອງ USB (ພິກັດຂອງກ່ອງ)


def mm(v):
    return v / 10.0  # Fusion API ໃຊ້ຫົວໜ່ວຍ cm


def P(x, y, z):
    return adsk.core.Point3D.create(mm(x), mm(y), mm(z))


def box(tbm, x0, y0, z0, x1, y1, z1):
    c = P((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
    obb = adsk.core.OrientedBoundingBox3D.create(
        c,
        adsk.core.Vector3D.create(1, 0, 0),
        adsk.core.Vector3D.create(0, 1, 0),
        mm(abs(x1 - x0)), mm(abs(y1 - y0)), mm(abs(z1 - z0)))
    return tbm.createBox(obb)


def cyl_z(tbm, x, y, z0, z1, d):
    r = mm(d / 2)
    return tbm.createCylinderOrCone(P(x, y, z0), r, P(x, y, z1), r)


def cut(tbm, target, tool):
    tbm.booleanOperation(target, tool, adsk.fusion.BooleanTypes.DifferenceBooleanType)


def join(tbm, target, tool):
    tbm.booleanOperation(target, tool, adsk.fusion.BooleanTypes.UnionBooleanType)


def make_box(tbm):
    body = box(tbm, 0, 0, 0, OL, OW, OH)
    cut(tbm, body, box(tbm, WALL, WALL, FLOOR, WALL + IN_L, WALL + IN_W, OH + E))

    # ຫູຍຶດ rack 2 ຂ້າງ (±Y) ກາງຄວາມຍາວ
    xc = OL / 2
    for (y0, y1, yh) in [(-EAR_OUT, 0.5, -EAR_OUT / 2), (OW - 0.5, OW + EAR_OUT, OW + EAR_OUT / 2)]:
        join(tbm, body, box(tbm, xc - EAR_LEN / 2, y0, 0, xc + EAR_LEN / 2, y1, EAR_T))
        cut(tbm, body, cyl_z(tbm, xc, yh, -E, EAR_T + E, EAR_HOLE_D))

    # ຂາຕັ້ງ perfboard 4 ມຸມ
    px0 = WALL + PB_GAP
    py0 = WALL + (IN_W - PB_W) / 2
    holes = [
        (px0 + PB_HOLE_INSET, py0 + PB_HOLE_INSET),
        (px0 + PB_L - PB_HOLE_INSET, py0 + PB_HOLE_INSET),
        (px0 + PB_HOLE_INSET, py0 + PB_W - PB_HOLE_INSET),
        (px0 + PB_L - PB_HOLE_INSET, py0 + PB_W - PB_HOLE_INSET),
    ]
    top = FLOOR + STANDOFF_H
    for (x, y) in holes:
        join(tbm, body, cyl_z(tbm, x, y, FLOOR - 0.5, top, STANDOFF_D))
    for (x, y) in holes:
        cut(tbm, body, cyl_z(tbm, x, y, FLOOR + 0.6, top + E, PILOT_D))

    # ຊ່ອງ USB ຝາ -X (ກົງກາງ SSN32)
    zc = top + PB_T + HEADER_H + SSN_T + USB_ABOVE
    cut(tbm, body, box(tbm, -E, SSN_YC - USB_W / 2, zc - USB_H / 2,
                       WALL + E, SSN_YC + USB_W / 2, zc + USB_H / 2))

    # ຮ່ອງສາຍ ຝາ +X
    cut(tbm, body, box(tbm, OL - WALL - E, OW / 2 - CABLE_W / 2, OH - CABLE_H,
                       OL + E, OW / 2 + CABLE_W / 2, OH + E))
    return body


def make_lid(tbm):
    y0 = OW + EAR_OUT + LID_GAP  # ວາງຝາໄວ້ຂ້າງກ່ອງ (ຫຼົບຫູຍຶດ)

    body = box(tbm, 0, y0, 0, OL, y0 + OW, LID_T)

    # ຂອບສຽບ (lip)
    lx0 = WALL + LIP_CLEAR
    lx1 = WALL + IN_L - LIP_CLEAR
    ly0 = y0 + WALL + LIP_CLEAR
    ly1 = y0 + WALL + IN_W - LIP_CLEAR
    lip = box(tbm, lx0, ly0, LID_T - 0.5, lx1, ly1, LID_T + LIP_H)
    cut(tbm, lip, box(tbm, lx0 + LIP_T, ly0 + LIP_T, LID_T - E,
                      lx1 - LIP_T, ly1 - LIP_T, LID_T + LIP_H + E))
    # ບາກຂອບໃຫ້ກົງຮ່ອງສາຍ (ຝາ +X) ສາຍຈະໄດ້ບໍ່ຖືກບີບ
    yc = y0 + OW / 2
    cut(tbm, lip, box(tbm, lx1 - LIP_T - E, yc - CABLE_W / 2, LID_T - E,
                      lx1 + E, yc + CABLE_W / 2, LID_T + LIP_H + E))
    top = LID_T + LIP_H + E
    # ຝາຖືກພິກຕາມແກນ X → Y ກັບດ້ານ: ແຖບຂ້າງ (ໃກ້ຝາ -Y ຂອງກ່ອງ) ຢູ່ດ້ານ +Y ຂອງຝາ
    ys = y0 + (OW - SIDE_Y)
    # ບາກຂອບອ້ອມປຸ່ມ ໃຫ້ນັອດປຸ່ມໃສ່ໄດ້
    cut(tbm, lip, cyl_z(tbm, BTN_X, ys, LID_T - E, top, BTN_NUT_D))
    join(tbm, body, lip)

    # ຮູປຸ່ມກົດ
    cut(tbm, body, cyl_z(tbm, BTN_X, ys, -E, top, BTN_D))

    # ຮູສຽງ buzzer
    half = (BUZ_GRID - 1) / 2.0
    for i in range(BUZ_GRID):
        for j in range(BUZ_GRID):
            x = BUZ_X + (i - half) * BUZ_PITCH
            y = ys + (j - half) * BUZ_PITCH
            cut(tbm, body, cyl_z(tbm, x, y, -E, top, BUZ_HOLE_D))
    return body


def add_body(design, name, tbody):
    root = design.rootComponent
    occ = root.occurrences.addNewComponent(adsk.core.Matrix3D.create())
    comp = occ.component
    comp.name = name
    if design.designType == adsk.fusion.DesignTypes.ParametricDesignType:
        base = comp.features.baseFeatures.add()
        base.startEdit()
        b = comp.bRepBodies.add(tbody, base)
        base.finishEdit()
    else:
        b = comp.bRepBodies.add(tbody)
    if b:
        b.name = name


def run(context):
    ui = None
    try:
        app = adsk.core.Application.get()
        ui = app.userInterface
        design = adsk.fusion.Design.cast(app.activeProduct)
        if not design:
            ui.messageBox('ກະລຸນາເປີດໄຟລ໌ Design ກ່ອນ ແລ້ວ Run ໃໝ່')
            return

        tbm = adsk.fusion.TemporaryBRepManager.get()
        add_body(design, 'ControlBox', make_box(tbm))
        add_body(design, 'Lid', make_lid(tbm))

        ui.messageBox(
            'ສ້າງແລ້ວ: ControlBox + Lid (v2)\n'
            'ກ່ອງນອກ {:.0f} x {:.0f} x {:.0f} mm (ບໍ່ລວມຫູຍຶດ)\n\n'
            'ສົ່ງອອກ: ຄລິກຂວາ component ເທິງສຸດ → Save As Mesh → 3MF'.format(OL, OW, OH))
    except:
        if ui:
            ui.messageBox('ຜິດພາດ:\n{}'.format(traceback.format_exc()))
