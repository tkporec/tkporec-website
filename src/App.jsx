import './index.css'
import Navbar from './components/Navbar'
import Hero from './components/Hero'
import Stats from './components/Stats'
import About from './components/About'
import Disciplines from './components/Disciplines'
import Results from './components/Results'
import Gallery from './components/Gallery'
import OurRace from './components/OurRace'
import Contact from './components/Contact'
import Footer from './components/Footer'
import Donations from './components/Donations'

function App() {
  const path = window.location.pathname.replace(/\/+$/, "")
  if (path === "/donacije") {
    return (
      <>
        <Navbar />
        <Donations />
        <Footer />
      </>
    )
  }
  return (
    <>
      <Navbar />
      <main>
        <Hero />
        <Stats />
        <About />
        <Disciplines />
        <Results />
        <Gallery />
        <OurRace />
        <Contact />
      </main>
      <Footer />
    </>
  )
}

export default App
