"""Browser regression against the local demo-studentsphere Firebase emulators."""
from uuid import uuid4
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]

def create_student(page):
    page.get_by_label('Email',exact=True).fill(f'student-{uuid4().hex}@example.test')
    page.get_by_label('Password',exact=True).fill('temporary-test-password')
    page.get_by_role('button',name='Create account').click()
    expect(page.locator('#workspace')).to_be_visible(timeout=20000)

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def run():
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=ROOT))
    Thread(target=server.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{server.server_port}/'
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel='chrome', timeout=20000)
        page = browser.new_page(viewport={'width':390,'height':844})
        errors = []
        page.on('pageerror',lambda exc: errors.append(str(exc)))
        page.goto(base+'?emulators=1')
        expect(page.get_by_role('link',name='Sign in to your workspace')).to_be_visible()
        assert page.evaluate("emulated && accountApp.options.projectId === 'demo-studentsphere'")
        page.get_by_role('link',name='Sign in to your workspace').click()
        create_student(page)
        first_uid = page.evaluate('accountAuth.currentUser.uid')
        page.get_by_role('link',name='Create a goal').click()
        page.get_by_label('Skill',exact=True).fill('JavaScript')
        page.get_by_label('What do you want to achieve?').fill('Build a calculator')
        page.get_by_label('Target date').fill('2027-03-01')
        page.get_by_role('button',name='Save goal').click()
        expect(page.locator('#status')).to_have_text('Saved.')
        page.reload()
        page.get_by_label('Related goal').select_option(index=1)
        page.get_by_label('Project title').fill('Budget calculator')
        page.get_by_label('What did you build or learn?').fill('Tracked monthly spending.')
        page.get_by_label('Show on profile').check()
        page.get_by_label('Include in résumé').check()
        page.get_by_role('button',name='Save project').click()
        page.get_by_role('button',name='Mark complete').click()
        page.once('dialog',lambda dialog:dialog.accept())
        page.get_by_role('button',name='Remove goal').click()
        expect(page.locator('#status')).to_have_text('Saved.')
        page.reload()
        expect(page.get_by_role('heading',name='Budget calculator')).to_be_visible()
        page.get_by_role('link',name='Profile',exact=True).click()
        expect(page.get_by_role('heading',name='Budget calculator')).to_be_visible()
        page.get_by_label('Name',exact=True).fill('Alex')
        page.get_by_role('button',name='Save profile').click()
        expect(page.locator('#status')).to_have_text('Saved.')
        page.get_by_role('link',name='Home',exact=True).click()
        expect(page.get_by_role('heading',name='Welcome back, Alex.')).to_be_visible()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.get_by_role('button',name='Dark mode').click()
        page.get_by_role('link',name='Open résumé builder').click()
        page.locator('[data-project-copy]').fill('Built an accessible budgeting tool.')
        page.get_by_role('button',name='Save résumé draft').click()
        expect(page.locator('#resume-status')).to_have_text('Draft saved.')
        page.reload()
        expect(page.locator('[data-project-copy]')).to_have_value('Built an accessible budgeting tool.')
        expect(page.locator('#resume-projects')).to_have_text('Built an accessible budgeting tool.')
        for index in range(1,8):
            page.evaluate(f"selectTemplate('template{index}')")
        if page.evaluate("!!window.jspdf && !!window.html2canvas"):
            with page.expect_download(timeout=45000) as download:
                page.get_by_role('button',name='Download PDF').click()
            with TemporaryDirectory() as tmp:
                pdf=Path(tmp)/'resume.pdf'
                download.value.save_as(pdf)
                assert pdf.read_bytes().startswith(b'%PDF-')
            print('Verified PDF download',flush=True)
        else:
            raise AssertionError('PDF libraries did not load')
        page.goto(base+'Post.html')
        expect(page.locator('select[name=project] option').last).to_have_text('Budget calculator')
        page.get_by_label('Purpose').select_option('Share a project')
        page.locator('select[name=project]').select_option(index=1)
        page.get_by_label('Message',exact=True).fill('My calculator release')
        page.get_by_role('button',name='Publish post').click()
        expect(page.locator('#status')).to_have_text('Post published.')
        expect(page.locator('#feed')).to_contain_text('Budget calculator')
        page.goto(base+'chat.html')
        page.locator('#username').fill('Alex')
        page.get_by_role('button',name='Join',exact=True).click()
        page.locator('#message-input').fill('Test message with <br> as text')
        page.get_by_role('button',name='Send',exact=True).click()
        expect(page.locator('#messages')).to_contain_text('Test message with <br> as text')
        page.get_by_role('button',name='Exit',exact=True).click()
        expect(page.locator('#join-screen')).to_be_visible()
        page.goto(base+'event-planner.html')
        expect(page.locator('#upcomingEventsList')).to_contain_text('No upcoming events')
        page.goto(base)
        page.get_by_role('button',name='Sign out').click()
        expect(page).to_have_url(base+'login.html')
        create_student(page)
        denied = page.evaluate("""async uid => {
          try { await studentRecord(uid).get(); return false; }
          catch (error) { return error.code === 'permission-denied'; }
        }""", first_uid)
        assert denied, 'Student B must not read Student A’s profile'
        write_denied = page.evaluate("""async uid => {
          try { await studentRecord(uid).set({name:'Other student'},{merge:true}); return false; }
          catch (error) { return error.code === 'permission-denied'; }
        }""", first_uid)
        assert write_denied, 'Student B must not edit Student A’s profile'
        expect(page.locator('#project-count')).to_have_text('0')
        expect(page.locator('#recent')).not_to_contain_text('Budget calculator')
        assert not errors, errors
        print('Passed guest, two-account workflow, mobile dashboard, project retention, résumé draft, community project selection, planner and logout.',flush=True)
        browser.close()
    server.shutdown()

if __name__ == '__main__':
    run()
