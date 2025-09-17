"use client"
import React,{useState} from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { CSSProperties } from 'react';

const styles: { [key: string]: CSSProperties } = {
  container: {
    fontFamily: 'Arial, sans-serif',
    backgroundColor: '#fff', // Set the background color to white
    minHeight: '100vh', // Ensure the container covers the full viewport height
    padding: '20px',
    boxSizing: 'border-box' as 'border-box', // Ensure padding doesn't affect overall width
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: '20px',
    borderBottom: '1px solid #eaeaea',
  },
  logoContainer: {
    display: 'flex',
    alignItems: 'center',
  },
  logo: {
    width: '40px',
    marginRight: '10px',
  },
  logoText: {
    fontSize: '20px',
    fontWeight: 'bold',
    color: '#0078D4',
  },
  main: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: '40px',
  },
  textSection: {
    flex: 1,
    paddingRight: '20px',
  },
  imageSection: {
    flex: 1,
    textAlign: 'center',
  },
  mainHeading: {
    fontSize: '36px',
    color: '#333',
    marginBottom: '20px',
  },
  boldText: {
    fontWeight: 'bold',
  },
  subText: {
    fontSize: '18px',
    color: '#555',
    marginBottom: '20px',
  },
  getStartedButton: {
    display: 'inline-block',
    background: 'linear-gradient(90deg, #0078D4 0%, #00A1F1 100%)', // Gradient color
    color: '#fff',
    border: 'none',
    borderRadius: '10px',
    padding: '12px 30px', // Increased padding for wider button
    fontSize: '18px',
    textDecoration: 'none',
    transition: 'background 0.3s ease', // Smooth transition for hover effect
  },
  getStartedButtonHover: {
    background: 'linear-gradient(90deg, #005bb5 0%, #0078d4 100%)', // Darker gradient on hover
  },
  engineerImage: {
    maxWidth: '100%',
    height: 'auto',
  },
};

const Home: React.FC = () => {
  const [isHovered, setIsHovered] = useState(false);
  return (
    <div style={styles.container}>
      {/* Header */}
      <header style={styles.header}>
        <div style={styles.logoContainer}>
          <Image src="/logo.png" alt="Azure DevOps" width="40" height="40" />
          <h1 style={styles.logoText}>Azure DevOps</h1>
        </div>
      </header>

      {/* Main Section */}
      <main style={styles.main}>
        <section style={styles.textSection}>
          <h2 style={styles.mainHeading}>
            Effortlessly analyze pipeline logs and save valuable time with <span style={styles.boldText}>Pipeline Log Analyzer</span>.
          </h2>
          <p style={styles.subText}>
            Get error message with the possible solution for the error line in the pipeline log.
          </p>
          <Link href="/uploadfile">
            <span
              style={isHovered ? { ...styles.getStartedButton, ...styles.getStartedButtonHover } : styles.getStartedButton}
              onMouseEnter={() => setIsHovered(true)}
              onMouseLeave={() => setIsHovered(false)}
            >
              Get Started
            </span>
          </Link>
        </section>
        <section style={styles.imageSection}>
          <Image
            src="/engineer.png" width={500} height={500}
            alt="Engineer"
            style={styles.engineerImage}
          />
        </section>
      </main>
    </div>
  );
};

export default Home;