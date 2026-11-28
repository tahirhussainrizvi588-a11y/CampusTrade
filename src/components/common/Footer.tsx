import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white pb-20 md:pb-0">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <Link to="/" className="font-display text-lg font-bold text-slate-900">
              CampusTrade
            </Link>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-600">
              A student-to-student marketplace built for university campuses to buy, sell, rent,
              exchange, and give away academic and hostel essentials safely.
            </p>
            <p className="mt-4 text-xs text-slate-500">
              Developed by Tahir Hussain Rizvi &amp; Samiullah.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900">Marketplace</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>
                <Link to="/browse" className="hover:text-slate-900 transition-colors">
                  Browse All Listings
                </Link>
              </li>
              <li>
                <Link to="/browse?type=free" className="hover:text-slate-900 transition-colors">
                  Student Giveaways
                </Link>
              </li>
              <li>
                <Link to="/browse?type=exchange" className="hover:text-slate-900 transition-colors">
                  Book &amp; Gear Exchange
                </Link>
              </li>
              <li>
                <Link to="/dashboard/listings/new" className="hover:text-slate-900 transition-colors">
                  Post an Item
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900">Campus Safety</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>Meet in well-lit campus commons or library areas.</li>
              <li>Inspect items in person before completing payment.</li>
              <li>Keep conversations and requests inside CampusTrade.</li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-6 text-xs text-slate-500">
          <p>&copy; {new Date().getFullYear()} CampusTrade. Built for university students.</p>
          <p>Verified campus trading · Row-Level Security protected</p>
        </div>
      </div>
    </footer>
  );
}
