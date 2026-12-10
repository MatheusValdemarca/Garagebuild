-- GarageBuild: dados de exemplo
-- Senhas de teste (já com hash bcrypt):
--   admin@garagebuild.com   -> admin123
--   cliente@garagebuild.com -> cliente123

INSERT INTO users (id, name, email, password_hash, role) VALUES
  (1, 'Dono da Oficina', 'admin@garagebuild.com',   '$2b$10$Lku4Fc6HqrV516hygTfZhOQDfrPB2wRakOQUh4ykRBAe9HP1Vdse2', 'admin'),
  (2, 'Cliente Teste',   'cliente@garagebuild.com', '$2b$10$OYuh75DDuh8XztgA2a28x.oUU3EjEq4OqJzbkWTiAyOF9MBMzsMFu', 'cliente');

-- A turbina tinha 3 unidades; 1 já está reservada no projeto de exemplo (estoque atual = 2).
-- O rail de combustível está com estoque 0 e o kit de freio com estoque 1, para testar o erro 409.
INSERT INTO parts (id, name, category, price, stock) VALUES
  (1, 'Turbina Garrett GT2860RS',                  'Turbo',     4890.00, 2),
  (2, 'Intercooler Frontal de Alumínio 600 mm',    'Turbo',     1650.00, 5),
  (3, 'Jogo de Pistões Forjados 86,5 mm',          'Motor',     2750.00, 4),
  (4, 'Comando de Válvulas Esportivo 280',         'Motor',     1890.00, 2),
  (5, 'Bicos Injetores 550cc (jogo de 4)',         'Injeção',   1450.00, 6),
  (6, 'Rail de Combustível com Regulador',         'Injeção',    690.00, 0),
  (7, 'Coilover Regulável (jogo de 4)',            'Suspensão', 5200.00, 2),
  (8, 'Kit de Freio Dianteiro 4 Pistões',          'Freios',    3800.00, 1),
  (9, 'Válvula Blow-off Esportiva',                'Turbo',      780.00, 6),
  (10, 'Downpipe Inox 3 polegadas',                'Turbo',     1250.00, 3),
  (11, 'Junta do Cabeçote Multicamada',            'Motor',      420.00, 8),
  (12, 'Velas de Ignição Iridium (jogo de 4)',     'Motor',      290.00, 12),
  (13, 'Bomba de Combustível Alta Vazão 255 L/h',  'Injeção',    560.00, 5),
  (14, 'Módulo de Injeção Programável',            'Injeção',   3200.00, 2),
  (15, 'Barra Estabilizadora Reforçada',           'Suspensão',  980.00, 4),
  (16, 'Molas Esportivas Rebaixadas (jogo de 4)',  'Suspensão', 1450.00, 6),
  (17, 'Pastilhas de Freio Cerâmicas (jogo)',      'Freios',     520.00, 10),
  (18, 'Flexíveis de Freio em Aço Trançado (jogo)','Freios',     340.00, 9);

INSERT INTO builds (id, user_id, car_model, engine, goal, status) VALUES
  (1, 2, 'Chevrolet Celta 2010',           '1.0 VHC 8v',            'Turbinar para chegar perto de 200 cv',                 'planejando'),
  (2, 1, 'Volkswagen Santana 2003',        'AP 2.0 8v',             'Kit turbo de rua bem acertado com injeção programável', 'em_montagem'),
  (3, 1, 'Toyota Corolla 2011',            '2.0 Dual VVT-i 16V',    'Acerto fino de suspensão, freios e resposta de motor',  'concluido'),
  (4, 1, 'Chevrolet Omega CD 1995',        '4.1 Powertech C41GE',   'Restauração mecânica e preparação aspirada de rua',     'planejando'),
  (5, 2, 'Volkswagen Jetta GLI 2.0 TSI',   'EA888 Gen 3',           'Stage 2 com downpipe inox, blow-off e freios upgrade',  'em_montagem'),
  (6, 2, 'Chevrolet Vectra Challenge 2002','2.2 MPFI 16V',          'Suspensão esportiva e preparação aspirada leve',        'planejando'),
  (7, 2, 'Volkswagen Gol 2003',            'AP 1.6 8v',             'Projeto clássico AP turbo para arrancada e rua',        'em_montagem'),
  (8, 2, 'Ford Del Rey Ghia',              'AP 1.8 8v',             'Sleeper clássico com comando bravo e injeção acertada', 'concluido');

INSERT INTO build_parts (build_id, part_id, quantity) VALUES
  (1, 1, 1),
  (2, 3, 1),
  (2, 4, 1),
  (2, 14, 1),
  (3, 16, 1),
  (3, 17, 1),
  (4, 12, 1),
  (4, 15, 1),
  (5, 9, 1),
  (5, 10, 1),
  (5, 18, 1),
  (6, 7, 1),
  (7, 5, 1),
  (7, 11, 1),
  (7, 13, 1),
  (8, 4, 1),
  (8, 12, 1);