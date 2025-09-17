import Link from 'next/link' 
import { useRouter } from 'next/navigation'

const Header= () => {
    const router = useRouter()
  return (//a href tag reloads the page but the link tag just loads the react component to mimin reload
    <header>
    <div className="container mx-auto flex justify-between items-center py-4">
      <div className="text-lg font-bold">
        <Link href="/">
          <a className="text-orange-700">Get started</a>
        </Link>
      </div>
      <div className="hidden justify-between items-center w-full lg:flex lg:w-auto lg:order-1" id="mobile-menu-2">
        <ul className="flex flex-col mt-4 font-medium lg:flex-row lg:space-x-8 lg:mt-0">
          <li>
            <Link href="/">
              <a
                className={`block py-2 pr-4 pl-3 duration-200 border-b border-gray-100 lg:hover:bg-transparent lg:border-0 hover:text-orange-700 lg:p-0`}
              >
                Home
              </a>
            </Link>
          </li>
          <li>
            <Link href="/about">
              <a
                className={`block py-2 pr-4 pl-3 duration-200 border-b border-gray-100 lg:hover:bg-transparent lg:border-0 hover:text-orange-700 lg:p-0`}
              >
                About
              </a>
            </Link>
          </li>
          {/* Add more links as needed */}
        </ul>
      </div>
    </div>
  </header>
  )
}

export default Header