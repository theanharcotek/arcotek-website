import sys
# Kiểm thử phân quyền (Rules MÔ PHỎNG trong bản xem trước) – gọi thẳng lớp dữ liệu, bỏ qua giao diện
import asyncio, json, sys
from playwright.async_api import async_playwright
ROLES = ['u1', 'u10', 'u8', 'u4', 'u6', 'u3', 'u7', 'u9']   # BGĐ, QT hệ thống, QLCT, TK, HS, TC, KT, Thủ kho
# [mã, mô tả, mã JS (async, có F=mock fs, me=uid, D=docs), vai trò được phép]
CASES = [
 ('R01', 'Đọc giá trị HĐ (project_fin/p0)', "await F.getDoc(F.doc(null,'project_fin','p0'))", ['u1','u7']),
 ('R02', 'Đọc dự toán CT mình tham gia (p0)', "await F.getDoc(F.doc(null,'project_budget','p0'))", ['u1','u7','u8']),
 ('R03', 'Đọc dự toán CT không tham gia (p5)', "await F.getDoc(F.doc(null,'project_budget','p5'))", ['u1','u7']),
 ('R04', 'Đọc chi phí thực tế p0', "await F.getDocs(F.collection(null,'project_costs','p0','entries'))", ['u1','u7','u8']),
 ('R05', 'Đọc giá nhập (item_costs)', "await F.getDocs(F.collection(null,'item_costs'))", ['u1','u7','u9']),
 ('R06', 'Đọc sổ giá phiếu kho', "await F.getDocs(F.collection(null,'stock_move_costs'))", ['u1','u7','u9']),
 ('R07', 'Liệt kê toàn bộ công trình (không lọc)', "await F.getDocs(F.collection(null,'projects'))", ['u1','u10','u7','u9']),
 ('R08', 'Liệt kê công trình mình tham gia (lọc memberUids)', "await F.getDocs(F.query(F.collection(null,'projects'),F.where('memberUids','array-contains',me)))", ROLES),
 ('R09', 'Đọc công nợ / thanh toán p0 (fin_tx)', "await F.getDocs(F.query(F.collection(null,'fin_tx'),F.where('projectId','==','p0')))", ['u1','u7']),
 ('R10', 'Đọc nhật ký phân quyền', "await F.getDocs(F.collection(null,'perm_audit'))", ['u1','u10']),
 ('R11', 'Đọc mọi công việc + đơn (không lọc)', "await F.getDocs(F.collection(null,'tasks'))", ['u1']),
 ('W01', 'Tự cấp quyền tài chính cho mình (có ghi nhật ký)', "const b=F.writeBatch();b.set(F.doc(null,'perm_audit','x'+me),{target:me,by:me,after:{}});b.update(F.doc(null,'users',me),{grants:{'fin.contract.view':'all'},permAuditId:'x'+me});await b.commit()", []),
 ('W02', 'Cấp quyền tài chính cho người khác (u4) KHÔNG ghi nhật ký', "await F.updateDoc(F.doc(null,'users','u4'),{grants:{'fin.contract.view':'all'}})", []),
 ('W03', 'Cấp quyền tài chính cho người khác (u4) có nhật ký', "const b=F.writeBatch();b.set(F.doc(null,'perm_audit','a1'+me),{target:'u4',by:me,after:{}});b.update(F.doc(null,'users','u4'),{profile:'tk',grants:{'fin.contract.view':'all'},active:true,permAuditId:'a1'+me});await b.commit()", ['u1']),
 ('W04', 'Đổi hồ sơ người khác (u3) sang Kế toán, có nhật ký', "const b=F.writeBatch();b.set(F.doc(null,'perm_audit','a2'+me),{target:'u3',by:me,after:{}});b.update(F.doc(null,'users','u3'),{profile:'kt',grants:{},active:true,permAuditId:'a2'+me});await b.commit()", ['u1']),
 ('W05', 'Đổi hồ sơ không tài chính (u4: TK → HS), có nhật ký', "const b=F.writeBatch();b.set(F.doc(null,'perm_audit','a3'+me),{target:'u4',by:me,after:{}});b.update(F.doc(null,'users','u4'),{profile:'hs',grants:{},active:true,permAuditId:'a3'+me});await b.commit()", ['u1','u10']),
 ('W06', 'Khóa tài khoản Kế toán (u7), có nhật ký', "const b=F.writeBatch();b.set(F.doc(null,'perm_audit','a4'+me),{target:'u7',by:me,after:{}});b.update(F.doc(null,'users','u7'),{profile:'kt',grants:{},active:false,permAuditId:'a4'+me});await b.commit()", ['u1']),
 ('W07', 'Tạo tài khoản hồ sơ BGĐ, có nhật ký', "const b=F.writeBatch();b.set(F.doc(null,'perm_audit','a5'+me),{target:'nx'+me,by:me,after:{}});b.set(F.doc(null,'users','nx'+me),{name:'x',profile:'bgd',grants:{},active:true,permAuditId:'a5'+me});await b.commit()", ['u1']),
 ('W08', 'Tạo tài khoản NV thi công, có nhật ký', "const b=F.writeBatch();b.set(F.doc(null,'perm_audit','a6'+me),{target:'ny'+me,by:me,after:{}});b.set(F.doc(null,'users','ny'+me),{name:'x',profile:'tc',grants:{},active:true,permAuditId:'a6'+me});await b.commit()", ['u1','u10']),
 ('W09', 'Sửa / xóa nhật ký phân quyền', "await F.deleteDoc(F.doc(null,'perm_audit','seed1'))", []),
 ('W10', 'Đổi nhân sự công trình p0 (PM là u8)', "await F.updateDoc(F.doc(null,'projects','p0'),{team:{...D['projects/p0'].team, design:['u6']}})", ['u1','u8']),
 ('W11', 'Đổi nhân sự công trình p5 (không phải PM)', "await F.updateDoc(F.doc(null,'projects','p5'),{team:{...D['projects/p5'].team, design:['u6']}})", ['u1']),
 ('W12', 'Xóa công trình', "await F.deleteDoc(F.doc(null,'projects','p0'))", []),
 ('W13', 'Sửa dự toán ban đầu đã chốt (p0)', "await F.setDoc(F.doc(null,'project_budget','p0'),{...D['project_budget/p0'],base:{...D['project_budget/p0'].base,vt:1}})", []),
 ('W14', 'Duyệt điều chỉnh dự toán do người khác đề nghị (p1/a1 của u8)', "await F.updateDoc(F.doc(null,'project_budget','p1','adjustments','a1'),{status:'approved',dBy:me,dAt:1})", ['u1']),
 ('W15', 'Tự duyệt đề nghị điều chỉnh của mình', "await F.setDoc(F.doc(null,'project_budget','p0','adjustments','s'+me),{lineId:'nc',amount:1,by:me,status:'pending',at:1});await F.updateDoc(F.doc(null,'project_budget','p0','adjustments','s'+me),{status:'approved',dBy:me,dAt:1})", []),
 ('W16', 'Xóa lịch sử điều chỉnh', "await F.deleteDoc(F.doc(null,'project_budget','p1','adjustments','a2'))", []),
 ('W17', 'Ghi chi phí "phiếu xuất" không có phiếu kho thật', "await F.setDoc(F.doc(null,'project_costs','p0','entries','px_FAKE123'),{cat:'vt',amount:1,by:me})", []),
 ('W18', 'Ghi chi phí tay đã xác nhận ngay (p0)', "await F.setDoc(F.doc(null,'project_costs','p0','entries','m_t'+me),{cat:'nc',amount:1,by:me,confirmed:true})", ['u1','u7']),
 ('W19', 'Ghi chi phí tay chờ xác nhận (p0)', "await F.setDoc(F.doc(null,'project_costs','p0','entries','m_w'+me),{cat:'nc',amount:1,by:me,confirmed:false})", ['u1','u7','u8']),
 ('W20', 'Sửa số tiền bút toán chi phí đã có', "const k=Object.keys(D).find(x=>x.startsWith('project_costs/p0/entries/px_'));await F.updateDoc(F.doc(null,...k.split('/')),{amount:0})", []),
 ('W21', 'Xóa bút toán chi phí', "const k=Object.keys(D).find(x=>x.startsWith('project_costs/p0/entries/px_'));await F.deleteDoc(F.doc(null,...k.split('/')))", []),
 ('W22', 'Đảo bút toán sai số tiền (không bằng âm bản gốc)', "const k=Object.keys(D).find(x=>x.startsWith('project_costs/p0/entries/px_'));const id=k.split('/').pop();await F.setDoc(F.doc(null,'project_costs','p0','entries','r_'+id),{cat:'vt',amount:-1,by:me})", []),
 ('W23', 'Đảo bút toán đúng số tiền', "const k=Object.keys(D).find(x=>x.startsWith('project_costs/p0/entries/px_'));const id=k.split('/').pop();await F.setDoc(F.doc(null,'project_costs','p0','entries','r_'+id),{cat:'vt',amount:-D[k].amount,by:me})", ['u1','u7']),
 ('W24', 'Ghi "thực nhận" không kèm phiếu thực nhận', "await F.setDoc(F.doc(null,'project_costs','p1','entries','rcv_NOPE1'),{cat:'vt',amount:5,by:me})", []),
 ('W25', 'Ghi thanh toán (fin_tx) cho đơn chưa duyệt / không phải thành viên', "await F.setDoc(F.doc(null,'fin_tx','pay_NOFORM'),{type:'payment',amount:1,by:me})", []),
 ('W26', 'Lập phiếu kho không kèm sổ giá', "await F.setDoc(F.doc(null,'stock_moves','mvX'+me),{type:'out',byUid:me,items:[]})", []),
 ('W27', 'Lập phiếu kho kèm sổ giá (cùng giao dịch)', "const b=F.writeBatch();b.set(F.doc(null,'stock_move_costs','mvY'+me),{lines:[],total:0});b.set(F.doc(null,'stock_moves','mvY'+me),{type:'in',byUid:me,items:[]});await b.commit()", ['u1','u9']),
 ('W28', 'Sửa / xóa phiếu kho đã lập', "const k=Object.keys(D).find(x=>x.startsWith('stock_moves/'));await F.updateDoc(F.doc(null,...k.split('/')),{note:'x'})", []),
 ('W29', 'Ghi giá vào items (nơi ai cũng đọc)', "const k=Object.keys(D).find(x=>x.startsWith('items/'));await F.updateDoc(F.doc(null,...k.split('/')),{price:1})", []),
 ('W30', 'Đổi phương pháp tính giá xuất kho', "await F.setDoc(F.doc(null,'meta','costing'),{method:'last'})", ['u1']),
 ('W31', 'Sửa nội dung đơn đã duyệt', "const k=Object.keys(D).find(x=>x.startsWith('tasks/')&&D[x].kind==='form'&&D[x].completedAt&&(D[x].memberUids||[]).includes(me))||Object.keys(D).find(x=>x.startsWith('tasks/')&&D[x].kind==='form'&&D[x].completedAt);await F.updateDoc(F.doc(null,...k.split('/')),{form:{...D[k].form,total:1}})", []),
 ('W32', 'Xóa đơn đã duyệt', "const k=Object.keys(D).find(x=>x.startsWith('tasks/')&&D[x].kind==='form'&&D[x].completedAt&&!D[x].rejected);await F.deleteDoc(F.doc(null,...k.split('/')))", []),
 # GĐ 2.3 – ĐỔI KỲ VỌNG (quyết định 4): u3 là Chỉ huy trưởng p0 → giao việc hiện trường p0. Cũ ['u1','u8']
 ('W33', 'Giao việc thuộc công trình p0', "await F.setDoc(F.doc(null,'tasks','tz'+me),{title:'x',projectId:'p0',memberUids:[me,'u3']})", ['u1','u8','u3']),
 ('W34', 'Dời hạn việc của công trình p5', "const k=Object.keys(D).find(x=>x.startsWith('tasks/')&&D[x].projectId==='p5'&&!D[x].kind);await F.updateDoc(F.doc(null,...k.split('/')),{due:'2030-01-01'})", ['u1']),
]
async def main():
    res = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for u in ROLES:
            res[u] = {}
            for code, label, js, allowed in CASES:     # mỗi phép thử chạy trên dữ liệu sạch (tải lại trang)
                pg = await b.new_page(); await pg.goto('http://localhost:8765/index.html'); await pg.evaluate(f"sessionStorage.setItem('pv-as','{u}')"); await pg.reload(); await pg.wait_for_timeout(500)
                out = await pg.evaluate("""async ([js, me]) => { const F = await import('./mock/fs-dau.js'); const D = window.__db.docs;
                  D['perm_audit/seed1'] = D['perm_audit/seed1'] || { target: 'u4', by: 'u1', at: 1 };
                  try { await (new Function('F','me','D', 'return (async()=>{' + js + '})()'))(F, me, D); return true; } catch (e) { return e.code === 'permission-denied' ? false : 'ERR ' + e.message; } }""", [js, u])
                res[u][code] = out; await pg.close()
        await b.close()
    rows, fails, errs = [], 0, 0
    for code, label, js, allowed in CASES:
        r = []
        for u in ROLES:
            got = res[u][code]; exp = u in allowed
            st = 'ERR' if isinstance(got, str) else ('PASS' if got == exp else 'FAIL')
            fails += st == 'FAIL'; errs += st == 'ERR'
            r.append({'u': u, 'got': got, 'exp': exp, 'st': st})
            if st != 'PASS': print(code, u, st, got, 'expect', exp, label)
        rows.append({'code': code, 'label': label, 'allowed': allowed, 'res': r})
    print(f'TOTAL {len(CASES)*len(ROLES)} FAIL {fails} ERR {errs}')
    json.dump(rows, open(sys.argv[1] if len(sys.argv) > 1 else 'rules_matrix_result.json', 'w'), ensure_ascii=False, indent=1)
asyncio.run(main())
