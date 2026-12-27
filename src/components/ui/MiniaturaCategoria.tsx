import {
  Beef,
  Flame,
  ShoppingBasket,
  Sparkles,
  Sprout,
  Store,
  UtensilsCrossed,
  Wheat,
  Wrench,
} from 'lucide-react';

interface MiniaturaCategoriaProps {
  categoria: string;
  size?: 'sm' | 'md' | 'lg';
}

const ESTILO_POR_CATEGORIA: Record<
  string,
  {
    bg: string;
    iconColor: string;
    label: string;
  }
> = {
  Almacén: { bg: 'bg-adobe-soft border-piedra', iconColor: 'text-tierra', label: 'Almacén' },
  Verdulería: { bg: 'bg-cardon-soft border-cardon/15', iconColor: 'text-cardon', label: 'Verdulería' },
  Carnicería: { bg: 'bg-terracota/10 border-terracota/15', iconColor: 'text-terracota', label: 'Carnicería' },
  Panadería: { bg: 'bg-ocre-soft border-ocre/20', iconColor: 'text-ocre', label: 'Panadería' },
  Limpieza: { bg: 'bg-cardon-soft border-cardon/15', iconColor: 'text-cardon', label: 'Limpieza' },
  'Garrafa y Energía': { bg: 'bg-terracota/10 border-terracota/15', iconColor: 'text-terracota', label: 'Energía' },
  Ferretería: { bg: 'bg-adobe-soft border-piedra', iconColor: 'text-obsidiana', label: 'Ferretería' },
  Gastronomía: { bg: 'bg-terracota/10 border-terracota/15', iconColor: 'text-terracota', label: 'Gastronomía' },
};

function renderIcon(categoria: string, className: string) {
  switch (categoria) {
    case 'Almacén':
      return <ShoppingBasket className={className} aria-hidden="true" />;
    case 'Verdulería':
      return <Sprout className={className} aria-hidden="true" />;
    case 'Carnicería':
      return <Beef className={className} aria-hidden="true" />;
    case 'Panadería':
      return <Wheat className={className} aria-hidden="true" />;
    case 'Limpieza':
      return <Sparkles className={className} aria-hidden="true" />;
    case 'Garrafa y Energía':
      return <Flame className={className} aria-hidden="true" />;
    case 'Ferretería':
      return <Wrench className={className} aria-hidden="true" />;
    case 'Gastronomía':
      return <UtensilsCrossed className={className} aria-hidden="true" />;
    default:
      return <Store className={className} aria-hidden="true" />;
  }
}

export function MiniaturaCategoria({ categoria, size = 'md' }: MiniaturaCategoriaProps) {
  const estilo = ESTILO_POR_CATEGORIA[categoria] ?? {
    bg: 'bg-adobe-soft border-piedra',
    iconColor: 'text-tierra',
    label: categoria,
  };

  const dims =
    size === 'sm'
      ? 'w-10 h-10 rounded-lg'
      : size === 'lg'
      ? 'w-14 h-14 rounded-xl'
      : 'w-12 h-12 rounded-xl';

  const iconDims =
    size === 'sm' ? 'w-5 h-5' : size === 'lg' ? 'w-7 h-7' : 'w-6 h-6';

  return (
    <div
      className={`${dims} ${estilo.bg} border shrink-0 flex items-center justify-center`}
      title={estilo.label}
      aria-hidden="true"
    >
      {renderIcon(categoria, `${iconDims} ${estilo.iconColor}`)}
    </div>
  );
}
