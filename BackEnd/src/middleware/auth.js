const jwt = require('jsonwebtoken');
const { User } = require('../models');
const JWT_SECRET = process.env.JWT_SECRET;

async function userFromRequest(req) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  try {
    const decoded = jwt.verify(header.split(' ')[1], JWT_SECRET);
    return await User.findByPk(decoded.id);
  } catch {
    return null;
  }
}

const authenticate = async (req, res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token requerido' });
  }
  const user = await userFromRequest(req);
  if (!user) return res.status(401).json({ error: 'Token inválido' });
  if (!user.active) return res.status(403).json({ error: 'Tu cuenta está desactivada' });
  req.user = user;
  next();
};

// Para rutas publicas 
const optionalAuthenticate = async (req, res, next) => {
  const user = await userFromRequest(req);
  if (user && user.active) req.user = user;
  next();
};

const authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'No tienes permiso para esta acción' });
    }
    next();
  };
};

module.exports = { authenticate, optionalAuthenticate, authorize, JWT_SECRET };