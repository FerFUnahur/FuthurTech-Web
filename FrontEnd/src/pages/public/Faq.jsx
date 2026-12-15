import { Container, Accordion } from 'react-bootstrap'
import { CURSOS_HABILITADOS, CONTACTO } from '../../config/sitio'

const faqs = [
  CURSOS_HABILITADOS
    ? { q: '¿Qué es FuthurTech?', a: 'FuthurTech es una plataforma de educación en línea especializada en tecnología y robótica. Ofrecemos cursos autoasistidos y kits de robótica para todos los niveles.' }
    : { q: '¿Qué es FuthurTech?', a: 'FuthurTech es una empresa de tecnología creada por la Universidad Nacional de Hurlingham. Diseñamos kits de robótica educativa armables, con los que se pueden crear distintos proyectos.' },
    { q: '¿Necesito experiencia previa?', a: 'No. Tenemos cursos desde nivel inicial hasta avanzado. Cada curso indica los requisitos previos necesarios.', cursos: true },
    { q: '¿Cómo son los cursos?', a: 'Son cursos 100% online y autoasistidos. Cada curso está dividido en módulos con lecciones en video, material teórico y ejercicios prácticos.', cursos: true },
    { q: '¿Obtengo un certificado?', a: 'Sí. Al completar todas las lecciones de un curso, recibirás un certificado digital descargable con un código único de verificación.', cursos: true },
    { q: '¿Cómo compro los kits de robótica?', a: 'Elegí el kit en la sección Productos, agregalo al carrito y completá tus datos. Por ahora los pedidos se retiran en Hurlingham: te escribimos para coordinar el día y horario.' },
    { q: '¿Cuáles son los medios de pago?', a: 'Tarjeta de crédito o débito a través de SiPago, o transferencia bancaria. Si tenés un cupón de descuento, lo podés usar pagando por transferencia. Los precios están expresados en pesos argentinos.' },
    { q: '¿Puedo ser instructor?', a: 'Sí. Si tenés experiencia en tecnología o robótica, contactanos para sumarte como instructor y crear tus propios cursos.', cursos: true },
    { q: '¿Cómo contactarlos?', a: `Podés usar nuestro formulario de contacto, escribirnos a ${CONTACTO.email} o por WhatsApp al ${CONTACTO.telefono}.` },
].filter((faq) => CURSOS_HABILITADOS || !faq.cursos)

function Faq() {
  return (
    <Container className="py-5">
      <h2 className="section-title">Preguntas Frecuentes</h2>
      <Accordion className="shadow-sm">
        {faqs.map((faq, i) => (
          <Accordion.Item eventKey={String(i)} key={i}>
            <Accordion.Header><strong>{faq.q}</strong></Accordion.Header>
            <Accordion.Body className="text-muted">{faq.a}</Accordion.Body>
          </Accordion.Item>
        ))}
      </Accordion>
    </Container>
  )
}

export default Faq
