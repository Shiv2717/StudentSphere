"""Browser regression against the local demo-studentsphere Firebase emulators."""
import os
import subprocess
from datetime import date
from uuid import uuid4
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
DEMO_CONFIG = """window.studentFirebaseConfig = {
    apiKey: 'emulator-only-key', projectId: 'demo-studentsphere',
    authDomain: 'demo-studentsphere.firebaseapp.com',
    databaseURL: 'https://demo-studentsphere-default-rtdb.firebaseio.com'
};"""
AUTH_LINE = 'const accountAuth = accountApp.auth();'
TEST_ACCOUNT = (ROOT / 'site/js/account.js').read_text(encoding='utf-8').replace(AUTH_LINE, AUTH_LINE + """
accountAuth.useEmulator('http://127.0.0.1:9099');
if (accountApp.firestore) accountApp.firestore().useEmulator('127.0.0.1',8080);
if (accountApp.database) accountApp.database().useEmulator('127.0.0.1',9000);
""")

def create_student(page):
    email = f'student-{uuid4().hex}@example.test'
    page.get_by_label('Email',exact=True).fill(email)
    page.get_by_label('Password',exact=True).fill('temporary-test-password')
    page.get_by_role('button',name='Create an account instead').click()
    page.get_by_role('button',name='Create account',exact=True).click()
    expect(page.locator('#workspace')).to_be_visible(timeout=20000)
    return email

class QuietHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path in ('/account.js', '/firebase-client.js'):
            body = (TEST_ACCOUNT if self.path == '/account.js' else DEMO_CONFIG).encode('utf-8')
            self.send_response(200)
            self.send_header('Content-Type','text/javascript; charset=utf-8')
            self.send_header('Content-Length',str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        else:
            super().do_GET()

    def log_message(self, *args):
        pass

def run(site_directory):
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=site_directory))
    Thread(target=server.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{server.server_port}/'
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel='chrome', timeout=20000)
        page = browser.new_page(viewport={'width':390,'height':844})
        errors = []
        page.on('pageerror',lambda exc: errors.append(str(exc)))
        page.goto(base)
        expect(page.get_by_role('link',name='Sign in to your workspace')).to_be_visible()
        assert page.evaluate("accountAuth.emulatorConfig && accountApp.options.projectId === 'demo-studentsphere'")
        page.get_by_role('link',name='Sign in to your workspace').click()
        first_email = create_student(page)
        first_uid = page.evaluate('accountAuth.currentUser.uid')
        page.get_by_role('link',name='Create a goal').click()
        page.get_by_label('Skill',exact=True).fill('JavaScript')
        page.get_by_label('What do you want to achieve?').fill('Build a calculator')
        page.get_by_label('Target date').fill('2027-03-01')
        page.get_by_role('button',name='Save goal').click()
        expect(page.locator('#status')).to_have_text('Saved.')
        page.reload()
        page.get_by_role('link',name='Home',exact=True).click()
        expect(page.get_by_role('heading',level=1)).to_have_text('Build a calculator')
        page.get_by_role('link',name='Log progress').click()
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
        page.get_by_role('button',name='Edit project').click()
        editor = page.get_by_role('dialog')
        editor.get_by_label('Demo link').fill('https://example.test/budget')
        editor.get_by_label('Public project summary').fill('A tool for budgeting.')
        editor.get_by_label('Skill tags').fill('JavaScript, Finance')
        editor.get_by_label('Add a milestone').fill('Released version one')
        editor.get_by_role('button',name='Save changes').click()
        expect(page.locator('#history')).to_contain_text('Released version one')
        page.get_by_role('link',name='Profile',exact=True).click()
        expect(page.get_by_role('heading',name='Budget calculator')).to_be_visible()
        page.get_by_label('Name',exact=True).fill('Alex')
        page.get_by_role('button',name='Save profile').click()
        expect(page.locator('#status')).to_have_text('Saved.')
        expect(page.locator('#member-preview')).to_be_hidden()
        page.get_by_role('link',name='Edit profile',exact=True).click()
        page.locator('#resume-import').set_input_files({'name':'student.txt','mimeType':'text/plain','buffer':b'Alex\nSkills: Python'})
        expect(page.get_by_label('Skills',exact=True)).to_have_value('Python')
        page.locator('#publish-resume').check()
        page.get_by_role('button',name='Publish profile',exact=True).click()
        expect(page.locator('#member-preview')).to_be_visible()
        guest_profile = browser.new_page()
        guest_profile.goto(base+'member.html?id='+first_uid)
        expect(guest_profile.locator('#member-card')).to_contain_text('Python')
        expect(guest_profile.get_by_role('button',name='Download résumé')).to_be_visible()
        page.once('dialog',lambda dialog:dialog.accept())
        page.get_by_role('button',name='Unpublish profile').click()
        expect(page.locator('#member-preview')).to_be_hidden()
        guest_profile.reload()
        expect(guest_profile.locator('#member-card')).to_contain_text('hasn’t published')
        guest_profile.close()
        page.locator('#portfolio-choices').get_by_label('Budget calculator').check()
        expect(page.locator('#portfolio-preview')).to_contain_text('A tool for budgeting.')
        page.get_by_role('button',name='Publish portfolio').click()
        public_link = page.locator('#published-link')
        expect(public_link).to_be_visible()
        visitor = browser.new_context()
        public_page = visitor.new_page()
        published_url = public_link.get_attribute('href')
        public_page.goto(published_url)
        expect(public_page.locator('#public-portfolio')).to_contain_text('Budget calculator')
        expect(public_page.locator('#public-portfolio')).not_to_contain_text('Tracked monthly spending.')
        expect(public_page.get_by_role('link',name='Open demo')).to_have_attribute('href','https://example.test/budget')
        page.get_by_role('button',name='Revoke link').click()
        expect(public_page.locator('#public-portfolio')).to_have_text('This portfolio is unavailable.')
        public_page.reload()
        expect(public_page.locator('#public-portfolio')).to_have_text('This portfolio is unavailable.')
        page.get_by_role('button',name='Publish portfolio').click()
        expect(public_link).to_be_visible()
        assert public_link.get_attribute('href') != published_url
        public_page.goto(published_url)
        expect(public_page.locator('#public-portfolio')).to_have_text('This portfolio is unavailable.')
        visitor.close()
        page.get_by_role('link',name='Home',exact=True).click()
        expect(page.locator('#focus').filter(has_text='Budget calculator')).to_be_visible()
        expect(page.locator('#activity-total')).to_have_text('2 updates')
        page.keyboard.press('Control+k')
        command = page.get_by_role('dialog')
        expect(command).to_be_visible()
        command.get_by_role('combobox').fill('Budget calculator')
        expect(command.get_by_role('option')).to_contain_text('Budget calculator')
        page.keyboard.press('Escape')
        expect(command).to_be_hidden()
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
        page.locator('#projects').fill(('Campus accessibility research project: longitudinal mapping study. ' + 'Compared travel times and documented accessible paths across campus. '*4 + '\n')*18)
        page.evaluate('updateResume()')
        with page.expect_download(timeout=45000) as download:
            page.get_by_role('button',name='Download PDF').click()
        with TemporaryDirectory() as tmp:
            pdf=Path(tmp)/'resume.pdf'
            download.value.save_as(pdf)
            assert pdf.read_bytes().startswith(b'%PDF-')
            import re
            assert len(re.findall(rb'/Type\s*/Page\b',pdf.read_bytes())) >= 2
        print('Verified PDF download',flush=True)
        page.goto(base+'Post.html')
        expect(page.locator('select[name=project] option').last).to_have_text('Budget calculator')
        page.get_by_label('Purpose').select_option('Share a project')
        page.locator('select[name=project]').select_option(index=1)
        page.locator('input[name=recruiting]').check()
        page.get_by_label('Message',exact=True).fill('My calculator release')
        page.get_by_role('button',name='Publish post').click()
        expect(page.locator('#status')).to_have_text('Post published.')
        expect(page.locator('#feed')).to_contain_text('Budget calculator')
        page.get_by_label('Looking for teammates only').check()
        page.get_by_label('Filter by skill').fill('Finance')
        expect(page.locator('#feed')).to_contain_text('My calculator release')
        page.get_by_label('Filter by skill').fill('Unmatched skill')
        expect(page.locator('#feed')).to_have_text('No matching posts.')
        page.goto(base+'chat.html')
        page.locator('#username').fill('Alex')
        page.get_by_role('button',name='Join',exact=True).click()
        page.locator('#message-input').fill('Test message with <br> as text')
        page.get_by_role('button',name='Send',exact=True).click()
        expect(page.locator('#messages')).to_contain_text('Test message with <br> as text')
        page.locator('#room-tools summary').click()
        room_name = 'Study room '+uuid4().hex[:8]
        page.get_by_label('Channel name').fill(room_name)
        page.locator('#room-create button').click()
        expect(page.locator('#message-input')).to_have_attribute('placeholder','Message '+room_name)
        expect(page.locator('#messages')).not_to_contain_text('Test message with <br> as text')
        page.locator('#message-input').fill('Channel-only message')
        page.get_by_role('button',name='Send',exact=True).click()
        expect(page.locator('#messages')).to_contain_text('Channel-only message')
        page.locator('#room-picker').select_option('')
        expect(page.locator('#messages')).to_contain_text('Test message with <br> as text')
        expect(page.locator('#messages')).not_to_contain_text('Channel-only message')
        page.get_by_role('button',name='Exit',exact=True).click()
        expect(page.locator('#join-screen')).to_be_visible()
        page.goto(base+'event-planner.html')
        expect(page.locator('#upcomingEventsList')).to_contain_text('No upcoming events')
        page.evaluate("""uid => localStorage.setItem('events:' + uid,JSON.stringify([{
            title:'Portfolio review',date:'2099-05-05',description:'Meet with advisor',tags:['academic']
        }]))""", first_uid)
        page.reload()
        expect(page.locator('#upcomingEventsList')).to_contain_text('Portfolio review')
        device = browser.new_context()
        other = device.new_page()
        other.goto(base+'login.html')
        other.get_by_label('Email',exact=True).fill(first_email)
        other.get_by_role('button',name='Reset password').click()
        expect(other.locator('#status')).to_contain_text('you’ll receive a password reset link')
        other.get_by_label('Email',exact=True).fill(first_email)
        other.get_by_label('Password',exact=True).fill('temporary-test-password')
        other.get_by_role('button',name='Sign in',exact=True).click()
        expect(other.locator('#event')).to_contain_text('Portfolio review')
        other.get_by_role('link',name='Open planner').click()
        expect(other.locator('#upcomingEventsList')).to_contain_text('Portfolio review')
        other.get_by_role('button',name='Edit',exact=True).click()
        event_form = other.get_by_role('dialog',name='Edit event')
        event_form.get_by_label('Title').fill('Updated review')
        event_form.get_by_label('Description').fill('Updated details')
        event_form.get_by_role('button',name='Save event').click()
        expect(page.locator('#upcomingEventsList')).to_contain_text('Updated review')
        other.once('dialog',lambda dialog:dialog.accept())
        other.get_by_role('button',name='Delete',exact=True).click()
        expect(page.locator('#upcomingEventsList')).to_contain_text('No upcoming events')
        today = date.today()
        other.locator('#calendar .day-add').nth(today.day - 1).press('Enter')
        event_form = other.get_by_role('dialog',name='New event')
        event_form.get_by_label('Title').fill('Design meetup')
        event_form.get_by_label('Tags').fill('Tech, tech')
        event_form.get_by_role('button',name='Save event').click()
        expect(page.locator('#upcomingEventsList')).to_contain_text('Design meetup')
        assert page.evaluate("""async uid => {
          try {
            await studentRecord(uid).collection('events').add({title:'',date:'bad',description:'',tags:[]});
            return false;
          } catch (error) { return error.code === 'permission-denied'; }
        }""", first_uid)
        device.close()
        page.goto(base)
        page.get_by_role('button',name='Sign out').click()
        expect(page).to_have_url(base+'login.html')
        page.goto(base+'event-planner.html')
        page.get_by_role('button',name='New event').click()
        guest_form = page.get_by_role('dialog',name='New event')
        guest_form.get_by_label('Title').fill('Guest study session')
        guest_form.get_by_label('Date').fill('2099-05-12')
        guest_form.get_by_role('button',name='Save event').click()
        expect(page.locator('#calendar-status')).to_contain_text('Saved on this device')
        page.goto(base+'login.html')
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
        page.goto(base+'event-planner.html')
        page.locator('#import-guest').click()
        expect(page.locator('#upcomingEventsList')).to_contain_text('Guest study session')
        expect(page.locator('#calendar-status')).to_contain_text('Saved to account')
        page.goto(base+'chat.html')
        page.locator('#room-picker').select_option(label=room_name)
        page.locator('#username').fill('Second student')
        page.get_by_role('button',name='Join',exact=True).click()
        expect(page.locator('#messages')).to_contain_text('Channel-only message')
        page.locator('#message-input').fill('Reply from second student')
        page.get_by_role('button',name='Send',exact=True).click()
        expect(page.locator('#messages')).to_contain_text('Reply from second student')
        page.locator('#room-picker').select_option('')
        expect(page.locator('#messages')).not_to_contain_text('Reply from second student')
        assert not errors, errors
        print('Passed portfolio publishing and revocation, project editing and milestones, community filters, cross-device calendar, account isolation and résumé export.',flush=True)
        browser.close()
    server.shutdown()

if __name__ == '__main__':
    with TemporaryDirectory() as site_directory:
        env = dict(os.environ, FIREBASE_WEB_API_KEY='emulator-only-key',
                   FIREBASE_PROJECT_ID='demo-studentsphere',
                   FIREBASE_AUTH_DOMAIN='demo-studentsphere.firebaseapp.com',
                   FIREBASE_DATABASE_URL='https://demo-studentsphere-default-rtdb.firebaseio.com')
        subprocess.run(['node', 'scripts/build.mjs', site_directory], cwd=ROOT, env=env, check=True)
        run(site_directory)
