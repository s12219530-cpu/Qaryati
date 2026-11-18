import * as authService from "./auth.service.js";

const register = async (req, res) => {
  const session = await authService.register(req.validated.body);

  return res.status(201).json({ data: session });
};

const login = async (req, res) => {
  const session = await authService.login(req.validated.body);

  return res.status(200).json({ data: session });
};

const getMe = async (req, res) => {
  const user = await authService.getProfile(req.user.id);

  return res.status(200).json({ data: user });
};

export { register, login, getMe };
