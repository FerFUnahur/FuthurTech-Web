import { useAuth } from '../../context/AuthContext'
import { Link } from 'react-router-dom'
import { Container, Row, Col, Button } from 'react-bootstrap'
import { CURSOS_HABILITADOS } from '../../config/sitio'

const PASOS = CURSOS_HABILITADOS
  ? [
    { titulo: 'Registrate', texto: 'Creá tu cuenta gratis y accedé a todos los cursos y productos.' },
    { titulo: 'Aprendé', texto: 'Cursos autoasistidos con videos, teoría y proyectos prácticos.' },
    { titulo: 'Certificate', texto: 'Completá los cursos y obtené certificados descargables.' },
  ]
  : [
    { titulo: 'Elegí tu kit', texto: 'Kits de robótica armables, con los que se pueden crear distintos proyectos.' },
    { titulo: 'Pagá como prefieras', texto: 'Con tarjeta de crédito o débito, o por transferencia con descuento.' },
    { titulo: 'Retiralo', texto: 'Coordinamos con vos el retiro del kit en Hurlingham.' },
  ]

function Home() {
  const { user } = useAuth()
  const isLoggedIn = !!user
  const role = user?.role

  return (
    <>
      <section className="hero-section">
        <Container>
          <Row className="align-items-center">
            <Col lg={7}>
              <h1>Transformá tu futuro con <span className="text-verde">tecnología</span> y <span className="text-naranja">robótica</span></h1>
              <p className="hero-lead fs-5 my-4">
                {CURSOS_HABILITADOS
                  ? 'Cursos autoasistidos, kits de robótica y una comunidad apasionada por la innovación. Todo lo que necesitás para dar el próximo paso.'
                  : 'Kits de robótica armables y dinámicos para aprender programación, electrónica y lógica creando tus propios proyectos.'}
              </p>
              <div className="d-flex gap-3 flex-wrap">
                {CURSOS_HABILITADOS ? (
                  <>
                    <Button as={Link} to="/cursos" size="lg" className="btn-verde fw-bold px-4">Explorar Cursos</Button>
                    <Button as={Link} to="/productos" size="lg" variant="outline-light" className="fw-bold px-4">Ver Productos</Button>
                  </>
                ) : (
                  <Button as={Link} to="/productos" size="lg" className="btn-verde fw-bold px-4">Ver los kits</Button>
                )}
              </div>
            </Col>
            <Col lg={5} className="d-none d-lg-block">
              <div className="hero-visual">
                <div className="hero-robot-icon">
                  <div className="circle">
                    <div className="circle-inner">
                      <div className="icon-center">
                        <i className="bi bi-robot"></i>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </Col>
          </Row>
        </Container>
      </section>

      {CURSOS_HABILITADOS && (
      <section className="stats-bar">
        <Container>
          <Row className="text-center">
            <Col md={3} xs={6} className="mb-3 mb-md-0"><div className="stat-number">500+</div><div>Estudiantes</div></Col>
            <Col md={3} xs={6} className="mb-3 mb-md-0"><div className="stat-number">15+</div><div>Cursos</div></Col>
            <Col md={3} xs={6} className="mb-3 mb-md-0"><div className="stat-number">50+</div><div>Productos</div></Col>
            <Col md={3} xs={6} className="mb-3 mb-md-0"><div className="stat-number">98%</div><div>Satisfacción</div></Col>
          </Row>
        </Container>
      </section>
      )}

      <section className="py-5">
        <Container>
          <h2 className="section-title text-center">¿Cómo funciona?</h2>
          <Row className="g-4">
            {PASOS.map((paso, i) => (
              <Col md={4} key={paso.titulo}>
                <div className="step-card">
                  <div className="step-number">{i + 1}</div>
                  <h5 className="fw-bold">{paso.titulo}</h5>
                  <p className="text-muted">{paso.texto}</p>
                </div>
              </Col>
            ))}
          </Row>
        </Container>
      </section>

      <section className="py-5 bg-light">
        <Container>
          <Row className="align-items-center">
            <Col lg={6} className="mb-4 mb-lg-0">
              <h2 className="section-title">
                {role === 'admin' ? 'Panel de Administración' : role === 'instructor' ? '¿Listo para enseñar?' : '¿Listo para empezar?'}
              </h2>
              <p className="fs-5 text-muted">
                {role === 'admin'
                  ? `Gestiona usuarios, ${CURSOS_HABILITADOS ? 'cursos, ' : ''}productos y pedidos desde el panel de administración.`
                  : role === 'instructor' 
                  ? 'Gestiona tus cursos y seguimiento de estudiantes desde tu panel docente.'
                  : CURSOS_HABILITADOS
                  ? 'Unite a FuthurTech y formá parte de la próxima generación de innovadores. Cursos, kits y una comunidad que te acompaña.'
                  : 'Elegí tu kit de robótica y empezá a construir tus propios proyectos.'
                }
              </p>
              <Button 
                as={Link} 
                to={
                  !CURSOS_HABILITADOS && role !== 'admin' && role !== 'instructor' ? '/productos' :
                  !isLoggedIn ? '/registro' : 
                  role === 'student' ? '/guia' : 
                  role === 'instructor' ? '/instructor' :
                  '/admin'
                } 
                size="lg" 
                className="btn-verde fw-bold px-4">
                {role === 'admin' || role === 'instructor' ? 'Ir a mi Panel' : CURSOS_HABILITADOS ? 'Comenzá Ahora' : 'Ver los kits'}
              </Button>
            </Col>
            <Col lg={6} className="text-center">
              <i className={role === 'admin' ? 'bi bi-gear-fill' : 'bi bi-mortarboard-fill'} style={{ fontSize: '8rem', color: 'var(--azul)', opacity: 0.2 }}></i>
            </Col>
          </Row>
        </Container>
      </section>
    </>
  )
}

export default Home