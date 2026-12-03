import { useRoute } from './lib/router';
import { BottomNav, DialogHost, ToastHost } from './components/ui';
import Home from './pages/Home';
import SetPage from './pages/SetPage';
import Editor from './pages/Editor';
import Flashcards from './pages/Flashcards';
import Learn from './pages/Learn';
import Test from './pages/Test';
import Match from './pages/Match';
import Blast from './pages/Blast';
import Blocks from './pages/Blocks';
import Library, { Search } from './pages/Library';
import Profile from './pages/Profile';

export default function App() {
  const r = useRoute();
  const id = r.id ?? '';
  let page;
  switch (r.name) {
    case 'set':
      page = <SetPage id={id} />;
      break;
    case 'edit':
      page = <Editor id={r.id} extra={r.extra} />;
      break;
    case 'flash':
      page = <Flashcards id={id} extra={r.extra} />;
      break;
    case 'learn':
      page = <Learn id={id} />;
      break;
    case 'test':
      page = <Test id={id} />;
      break;
    case 'match':
      page = <Match id={id} />;
      break;
    case 'blast':
      page = <Blast id={id} />;
      break;
    case 'blocks':
      page = <Blocks id={id} />;
      break;
    case 'library':
      page = <Library />;
      break;
    case 'search':
      page = <Search />;
      break;
    case 'profile':
      page = <Profile />;
      break;
    case 'auth':
      page = <Profile showAuth />;
      break;
    default:
      page = <Home />;
  }
  const showNav = ['home', 'library', 'search', 'profile', 'auth'].includes(r.name) || (r.name === 'edit' && !r.id);
  return (
    <div className="shell">
      <main key={r.key} className="view">
        {page}
      </main>
      {showNav && <BottomNav />}
      <ToastHost />
      <DialogHost />
    </div>
  );
}
