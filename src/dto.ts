import { IsBoolean, IsInt, IsString, Length, Matches, Max, Min } from 'class-validator';
export class Nombre {
 @IsString() @Length(2,80) @Matches(/\S/) nombre!:string;
}
export class Sala extends Nombre {
 @IsInt() @Min(1) @Max(500) aforo!:number;
}
export class Estado { @IsBoolean() activo!:boolean }
export class Periodo {
 @IsString() inicio!:string;
 @IsString() fin!:string;
}
export class Reserva extends Periodo {
 @IsInt() @Min(1) @Max(2147483647) salaId!:number;
 @IsInt() @Min(1) @Max(500) personas!:number;
}
